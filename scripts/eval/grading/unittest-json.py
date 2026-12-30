import json
import sys
import unittest

found = {}


class Result(unittest.TestResult):
    def note(self, test, status, err=None):
        found.setdefault(test.id(), {"status": status, "message": str(err[1])[-400:] if err else ""})

    def addSuccess(self, test):
        self.note(test, "pass")

    def addFailure(self, test, err):
        self.note(test, "fail", err)

    def addError(self, test, err):
        self.note(test, "error", err)

    def addSkip(self, test, reason):
        self.note(test, "skip")

    def addSubTest(self, test, subtest, err):
        if err:
            found[test.id()] = {"status": "fail" if issubclass(err[0], test.failureException) else "error", "message": str(err[1])[-400:]}


sys.path.insert(0, ".")
unittest.defaultTestLoader.discover("tests").run(Result())
with open(sys.argv[1], "w") as f:
    json.dump(found, f)
