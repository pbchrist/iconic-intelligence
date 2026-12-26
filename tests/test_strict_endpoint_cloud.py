"""Regression tests for the Nov 7 local inference route mixup."""
import os
import sys
import unittest
from unittest.mock import patch
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import server


class RouteRegression(unittest.TestCase):
    def test_explicit_endpoint_is_only_discovery_candidate(self):
        with patch.object(server, 'LLM_URL', 'http://127.0.0.1:8097/v1'):
            m = server.Model()
            self.assertFalse(m.detect())
            self.assertFalse(m.online)
            self.assertNotEqual(m.url, 'http://127.0.0.1:8092/v1')

    def test_wrong_model_on_live_smart_stack_is_rejected(self):
        with patch.object(server, 'LLM_URL', 'http://127.0.0.1:8092/v1'), patch.object(server,'LLM_MODEL','/home/patrick/models/Qwen3.8-27B-Q4_K_M.gguf'):
            m = server.Model()
            self.assertFalse(m.detect())
            self.assertFalse(m.online)

    def test_configured_alias_is_discovered(self):
        import io, json
        payload = {"data": [{"id": "legacy-model", "aliases": ["legacy-model", "qwen4-35b-a3b-uncensored"]}]}
        with patch.object(server, 'LLM_URL', 'http://127.0.0.1:8082/v1'), patch.object(server, 'LLM_MODEL', 'qwen4-35b-a3b-uncensored'), patch.object(server.urllib.request, 'urlopen', return_value=io.BytesIO(json.dumps(payload).encode())):
            m = server.Model()
            self.assertTrue(m.detect())
            self.assertEqual(m.model, 'qwen4-35b-a3b-uncensored')

    def test_identity_questions_and_business_model_questions(self):
        for q in ("What exact AI model are you running right now?", "What model are you using?", "Are you still running Qwen3.8-27B?", "What model are you?", "What's your current model?"):
            self.assertTrue(server.is_model_identity_question(q), q)
        for q in ("What model are you recommending?", "Which model has the highest gross?", "What is the Sierra model?", "What AI model should my business deploy?"):
            self.assertFalse(server.is_model_identity_question(q), q)

    def test_runtime_identity_is_not_inferred_from_history(self):
        answer = server.runtime_model_identity({"online": True, "private": True, "model": "Qwen4 35B-A3B"})
        self.assertIn("Qwen4 35B-A3B", answer)
        self.assertNotIn("Qwen3.8", answer)
        self.assertIn("not currently reachable", server.runtime_model_identity({"online": False, "model": "Qwen4"}))

    def test_cloud_is_hermes_codex_and_tool_free(self):
        from subprocess import CompletedProcess
        with patch.object(server.subprocess, 'run', return_value=CompletedProcess([], 0, 'OK\n', '')) as call:
            self.assertEqual(server.cloud_reply([{'role': 'user', 'content': 'hello'}]), 'OK')
            args = call.call_args.args[0]
            self.assertIn('gpt-5.6-sol', args)
            self.assertIn('openai-codex', args)
            self.assertIn('--safe-mode', args)

if __name__ == '__main__':
    unittest.main()
