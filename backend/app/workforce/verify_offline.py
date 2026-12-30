"""Local ONLY verification. Mock providers and deterministic fixtures, no authentication/security proof."""
import argparse, json, pathlib, socket, sys, tempfile, unittest, urllib.request
from unittest.mock import patch
ROOT=pathlib.Path(__file__).resolve().parent
if __package__:
    from . import runner, owner_brief, dashboard_export
else:
    sys.path.insert(0,str(ROOT.parent.parent))
    from app.workforce import runner, owner_brief, dashboard_export

def reject_network(*args, **kwargs):
    raise AssertionError("Network is prohibited in this verification")
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output",required=True,type=pathlib.Path)
    a=p.parse_args()
    if a.output.exists():p.error("Choose a fresh report path")
    root=ROOT
    with patch.object(urllib.request,"urlopen",side_effect=reject_network) as u, patch.object(socket.socket,"connect",side_effect=reject_network) as c, patch.object(socket.socket,"connect_ex",side_effect=reject_network) as cx:
        suite=unittest.defaultTestLoader.discover(str(root/"tests"))
        result=unittest.TextTestRunner(verbosity=2).run(suite)
        if not result.wasSuccessful():return 1
        with tempfile.TemporaryDirectory() as d:
            _,run=runner.run(runner.read(root/"examples/pilot_input.json"),runner.read(root/"knowledge/green_diamond.json"),selection="nine",mode="fixture",output=d)
            brief=owner_brief.build(run);dash=dashboard_export.build(run)
            assert run["execution_mode"]=="fixture" and run["input_data_mode"]=="synthetic" and run["run_status"]=="completed"
            assert [r["agent_id"] for r in run["agents"]]==runner.ORDER
            assert run["api_attempts"]==0 and not run["usage_complete"] and not run["outbound_actions_enabled"]
            assert len(brief["review_queue"])==9 and all(not i["can_publish"] for i in brief["review_queue"])
            assert dash["social_metrics"]==[] and dash["social_metrics_state"]=="not_connected"
            assert not (u.called or c.called or cx.called), "Network attempt occurred"
            report={"classification":"OFFLINE_SYNTHETIC_ONLY","regression_cases":result.testsRun,"all_passed":True,"actual_api_calls":0,"fixture_run_id":run["run_id"],"roles":[r["agent_id"] for r in run["agents"]],"fixture_role_completions":9,"drafts_pending_review":9,"usage_complete":False,"social_metrics_state":"not_connected","network_attempts_detected":0,"live_proof":"NOT_RUN","external_actions_enabled":False}
        a.output.write_text(json.dumps(report,indent=2)+"\n")
    print("Offline verification only: 0 actual API calls. Live proof NOT_RUN.")
    return 0
if __name__=="__main__":sys.exit(main())
