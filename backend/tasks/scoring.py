from datetime import datetime, date
from collections import defaultdict, deque

DEFAULT_WEIGHTS = {
    'urgency': 0.4,
    'importance': 0.35,
    'effort': 0.15,
    'dependency': 0.10
}

def parse_date(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, '%Y-%m-%d').date()
    except:
        return None

def detect_cycle(tasks):
    graph = defaultdict(list)
    ids = set()

    for t in tasks:
        tid = t.get('id')
        ids.add(tid)
        for d in t.get('dependencies', []):
            graph[tid].append(d)

    indeg = defaultdict(int)
    for u in ids:
        for v in graph[u]:
            indeg[v] += 1

    q = deque([u for u in ids if indeg[u] == 0])
    visited = 0

    while q:
        u = q.popleft()
        visited += 1
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)

    return visited != len(ids)

def normalize(v, vmin, vmax):
    if vmax == vmin:
        return 0.0
    return (v - vmin) / (vmax - vmin)

def analyze_tasks_score(tasks, strategy='smart', weights=None):
    weights = weights or DEFAULT_WEIGHTS.copy()
    today = date.today()

    id_map = {}
    for i, t in enumerate(tasks):
        t.setdefault('id', t.get('id') or f'gen-{i}')
        t.setdefault('title', t.get('title', 'Untitled'))
        t.setdefault('estimated_hours', float(t.get('estimated_hours') or 1.0))
        t.setdefault('importance', int(t.get('importance') or 5))
        t.setdefault('dependencies', t.get('dependencies') or [])
        t['_due_date_obj'] = parse_date(t.get('due_date'))
        id_map[t['id']] = t

    if detect_cycle(tasks):
        for t in tasks:
            t['warning'] = 'circular dependency detected'
        weights['dependency'] = 0.0

    urgencies=[]; importances=[]; efforts=[]
    dep_count = defaultdict(int)

    for t in tasks:
        dd = t['_due_date_obj']
        days = (dd - today).days if dd else 999

        raw_urg = -days if days < 0 else max(0, (30 - days))

        urgencies.append(raw_urg)
        importances.append(t['importance'])
        efforts.append(t['estimated_hours'])

        for other in tasks:
            if t['id'] in (other.get('dependencies') or []):
                dep_count[t['id']]+=1

    umin, umax = (min(urgencies), max(urgencies)) if urgencies else (0,1)
    imin, imax = (min(importances), max(importances)) if importances else (1,10)
    emin, emax = (min(efforts), max(efforts)) if efforts else (0.5,10)

    scored=[]

    for t in tasks:
        dd = t['_due_date_obj']
        days = (dd - today).days if dd else 999
        raw_urg = -days if days < 0 else max(0, (30 - days))

        u = normalize(raw_urg, umin, umax)
        imp = normalize(t['importance'], imin, imax)
        eff = 1.0 - normalize(t['estimated_hours'], emin, emax)
        dep = normalize(dep_count.get(t['id'], 0), 0, max(1, max(dep_count.values()) if dep_count else 1))

        w = weights.copy()
        if strategy == 'fast':
            w = {'urgency':0.2,'importance':0.2,'effort':0.5,'dependency':0.1}
        elif strategy == 'impact':
            w = {'urgency':0.2,'importance':0.6,'effort':0.1,'dependency':0.1}
        elif strategy == 'deadline':
            w = {'urgency':0.7,'importance':0.1,'effort':0.1,'dependency':0.1}

        score = u*w['urgency'] + imp*w['importance'] + eff*w['effort'] + dep*w['dependency']

        label = 'Low'
        if score >= 0.66: label='High'
        elif score >= 0.33: label='Medium'

        explanation = f"Urgency:{u:.2f}, Importance:{imp:.2f}, EffortBonus:{eff:.2f}, Dep:{dep:.2f}"

        entry = {
            'id': t['id'],
            'title': t['title'],
            'due_date': t.get('due_date'),
            'estimated_hours': t.get('estimated_hours'),
            'importance': t.get('importance'),
            'dependencies': t.get('dependencies'),
            'score': score,
            'priority_label': label,
            'explanation': explanation
        }

        if t.get('warning'):
            entry['warning'] = t['warning']

        scored.append(entry)

    def sort_key(x):
        dd = parse_date(x.get('due_date'))
        dd_val = (dd - today).days if dd else 9999
        return (-x['score'], dd_val, -x['importance'])

    scored.sort(key=sort_key)
    return scored

def suggest_top_tasks(tasks, top_n=3):
    analyzed = analyze_tasks_score(tasks)
    suggestions = []
    for t in analyzed[:top_n]:
        suggestions.append({
            'id': t['id'],
            'title': t['title'],
            'score': t['score'],
            'why': f"Selected because: {t['explanation']}"
        })
    return suggestions
