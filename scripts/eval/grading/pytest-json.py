import json
import sys

import pytest

found = {}


class Plugin:
    def pytest_runtest_logreport(self, report):
        id = report.nodeid.replace("[", "(").replace(".py::", ".")
        if report.when == "call" or report.outcome != "passed":
            message = getattr(getattr(report.longrepr, "reprcrash", None), "message", "")
            own = message.startswith(("assert", "AssertionError", "Failed: DID NOT"))
            status = {"passed": "pass", "skipped": "skip", "failed": "fail" if own else "error"}[report.outcome]
            found[id] = {"status": status, "message": message[:400]}

    def pytest_collectreport(self, report):
        if report.failed:
            found["collect " + report.nodeid] = {"status": "error", "message": str(report.longrepr)[-400:]}


pytest.main(["-q", "-p", "no:cacheprovider"], plugins=[Plugin()])
with open(sys.argv[1], "w") as f:
    json.dump(found, f)
