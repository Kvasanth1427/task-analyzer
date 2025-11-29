# Smart Task Analyzer — Assignment Submission

Includes a Django backend and a simple frontend (HTML/CSS/JS). This project implements:

- POST /api/tasks/analyze/ → Analyze tasks and return sorted tasks with scores.
- GET /api/tasks/suggest/ → Return top 3 suggested tasks with explanations.
- Frontend with task form, bulk JSON paste, and strategy selector.
- Unit tests (3+) for the scoring algorithm.

## How to run (local)

### 1. Setup virtual environment
```bash
python -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
```

### 2. Run server
```bash
cd backend
python manage.py migrate
python manage.py runserver
```

### 3. Open frontend
Open:
```
frontend/index.html
```

## Algorithm summary
See `backend/tasks/scoring.py`.

- Score = weighted combination of urgency, importance, effort, dependency.
- Supports multiple strategies:
  - smart
  - fast
  - impact
  - deadline
- Detects circular dependencies.
- Handles invalid/missing fields with defaults.

## Unit Tests
Included in `backend/tasks/tests.py`.

