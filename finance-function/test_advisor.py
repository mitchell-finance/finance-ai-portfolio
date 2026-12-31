"""No network or API credit required."""
import unittest
from unittest.mock import patch
import sqlite3
import server, advisor

class AdvisorTests(unittest.TestCase):
    def setUp(self):
        self.db=server.connect(':memory:')
        self.addCleanup(self.db.close)
        self.s=server.review(self.db,'test')
    def respond(self,fn):
        with patch.object(advisor,'invoke',side_effect=fn):
            return advisor.respond(self.db,'test',{'question':'Check the cash'},self.s)
    def test_read_only(self):
        out=self.respond([{'ids':['cash','profit']},{'refs':['cash'],'decision':'Hold','reason':'Check receipts','nextStep':'Review bank'}])
        self.assertEqual(out['sources'][0]['facts']['Thursday'],'£80,000')
        self.assertEqual(self.s,server.review(self.db,'test'))
    def test_outage(self):
        r=advisor.respond(self.db,'test',{'offline':True},self.s,True)
        self.assertEqual(r['run']['status'],'Held')
        self.assertEqual(r['run']['estimate'],0)
    def test_draft_guards(self):
        for text,refs in [('Approve £400',['cash']),('Hold',[])]:
            out=self.respond([{'ids':['cash']},{'refs':refs,'decision':text,'reason':'Why','nextStep':'Review'}])
            self.assertEqual(out['run']['status'],'Held')
    def test_parallel_update(self):
        def fake(prompt,payload,schema,usage):
            if 'sources' in payload and 'cash' in payload['sources'] and len(payload['sources'])>1:
                return {'ids':['cash']}
            server.review(self.db,'test','run',0)
            return dict(refs=['cash'],decision='Hold',reason='Check',nextStep='Wait')
        self.assertIn('changed',self.respond(fake)['error'])
    def test_context_is_scoped(self):
        server.review(self.db,'test','run',0)
        server.review(self.db,'test','approve',1)
        after=server.review(self.db,'test','late',2)
        old=server.review(self.db,'other')
        self.assertEqual(advisor.evidence(self.db,'test',after)['group']['facts']['metrics']['open'],4693368)
        self.assertEqual(advisor.evidence(self.db,'other',old)['group']['facts']['metrics']['open'],4753368)
    def test_failed_batch(self):
        with patch.object(advisor,'invoke',return_value={'labels':['Paid']}):
            with self.assertRaises(advisor.Unavailable):advisor.run_eval({})
