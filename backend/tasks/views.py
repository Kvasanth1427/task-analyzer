import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .scoring import analyze_tasks_score, suggest_top_tasks

@csrf_exempt
def analyze_tasks(request):
    if request.method != 'POST':
        return JsonResponse({'error':'POST required'}, status=405)

    try:
        payload = json.loads(request.body.decode('utf-8'))
        tasks = payload.get('tasks', [])
        strategy = payload.get('strategy','smart')

        result = analyze_tasks_score(tasks, strategy=strategy)
        return JsonResponse({'tasks': result}, safe=False)

    except Exception as e:
        return JsonResponse({'error': str(e)}, status=400)

def suggest_tasks(request):
    try:
        q = request.GET.get('tasks')
        tasks = json.loads(q) if q else []
        items = suggest_top_tasks(tasks)
        return JsonResponse({'suggestions': items}, safe=False)
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=400)
