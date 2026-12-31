# How the website runs the exercise

[Open the live exercise](https://mitchellfinance.co.uk/finance-operations/) · [Python application and tests](../README.md)

The website runs the ledger, decisions and simulated CRM in the visitor’s tab. The separate Python application in the parent folder demonstrates the HTTP boundary and two local databases. Its ZIP is self-contained for the local exercises and excludes this website adapter.

From the finance-function directory, run `python hosted/publish.py public/finance-operations` then `python -m http.server 8000 --bind 127.0.0.1 --directory public`. Visit http://127.0.0.1:8000/finance-operations/ to try the browser exercises. A static server has no AI endpoint. Use the live website for that part.

* [Browser adapter](client.js) builds the model context and joins returned references to figures computed separately. [Monday](desk.js), [group](group.js) and [board](board.js) contain the simulated workflows.
* [Server handler](finance-api.js) is an excerpt for integration into the website Worker. The site supplies the same-origin JSON route, HTTP and encoding helpers, protected environment bindings and the 12 examples from `advisor.CASES` as `financeCases`. No browser credentials are required.
* The server reserves each AI request before calling the provider, including failed attempts. Limits are 10 per network address per UTC day, 100 per UTC day across the demonstration and 1,000 per UTC month. Other website services use separate counters.
* AI can suggest a check or classify a fictional reply. It cannot post transactions or contact a customer. The client supplies the fictional figures and can change them. The evidence is for a demonstration and cannot authorise a real payment.
