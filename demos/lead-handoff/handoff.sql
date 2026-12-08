-- Fixed-width UTC timestamps. One cohort row per qualification record.
WITH cohort AS (
    SELECT q.*, ROW_NUMBER() OVER (
        PARTITION BY person_id, account_id
        ORDER BY qualified_at, lead_id
    ) AS occurrence
    FROM qualification q
    WHERE qualified_at <= :cutoff
), routes AS (
    SELECT c.*, a.account_owner,
           COALESCE(a.account_owner, 'SDR-East') AS expected_owner
    FROM cohort c LEFT JOIN accounts a USING (account_id)
), assignments AS (
    SELECT r.*, (
        SELECT MIN(e.occurred_at) FROM activity e
        WHERE e.lead_id = r.lead_id AND e.kind = 'assigned'
          AND e.actor = r.expected_owner
          AND e.occurred_at BETWEEN r.qualified_at AND :cutoff
    ) AS assigned_at
    FROM routes r
), evidence AS (
    SELECT a.*, (
        SELECT MIN(e.occurred_at) FROM activity e
        WHERE e.lead_id = a.lead_id AND e.kind = 'outreach'
          AND e.actor = a.expected_owner
          AND e.occurred_at BETWEEN a.assigned_at AND :cutoff
    ) AS contacted_at
    FROM assignments a
)
SELECT lead_id, expected_owner, assigned_at, contacted_at,
       CASE
         WHEN occurrence > 1 THEN 'Duplicate qualification'
         WHEN assigned_at IS NULL AND :cutoff > datetime(qualified_at, '+1 hour') THEN 'Routing overdue'
         WHEN assigned_at IS NULL THEN 'Awaiting assignment'
         WHEN account_owner IS NOT NULL AND assigned_at > datetime(qualified_at, '+1 hour')
           THEN 'With account owner (late)'
         WHEN account_owner IS NOT NULL THEN 'With account owner'
         WHEN contacted_at IS NULL AND :cutoff > datetime(qualified_at, '+4 hours') THEN 'Follow-up overdue'
         WHEN contacted_at IS NULL THEN 'Awaiting outreach'
         WHEN contacted_at > datetime(qualified_at, '+4 hours')
           OR assigned_at > datetime(qualified_at, '+1 hour') THEN 'Completed late'
         ELSE 'On time'
       END AS outcome
FROM evidence ORDER BY lead_id;
