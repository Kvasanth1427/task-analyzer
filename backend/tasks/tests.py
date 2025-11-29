from django.test import SimpleTestCase
from .scoring import analyze_tasks_score, detect_cycle, suggest_top_tasks

class ScoringTests(SimpleTestCase):

    def test_overdue_task_prioritized(self):
        tasks=[
            {'id':'a','title':'A','due_date':'2000-01-01','estimated_hours':2,'importance':5,'dependencies':[]},
            {'id':'b','title':'B','due_date':'2099-01-01','estimated_hours':2,'importance':5,'dependencies':[]}
        ]
        res = analyze_tasks_score(tasks)
        self.assertEqual(res[0]['id'], 'a')

    def test_circular_detection(self):
        tasks=[{'id':'a','dependencies':['b']},{'id':'b','dependencies':['a']}]
        self.assertTrue(detect_cycle(tasks))

    def test_suggest_returns_three_or_less(self):
        tasks=[{'id':'a','due_date':'2025-12-01','estimated_hours':1,'importance':9,'dependencies':[]}]
        s = suggest_top_tasks(tasks, top_n=3)
        self.assertTrue(len(s)<=3)
