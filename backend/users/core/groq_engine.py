"""
groq_engine.py
==============
AI-powered learning content generator using the GROQ API.

Three public functions:
  generate_roadmap(role)  → list[str]   ordered skill names
  generate_tasks(skill)   → list[str]   15 learning tasks
  generate_exam(skill)    → list[dict]  15 MCQ questions

All functions have a robust local fallback so the app continues to
work even when the API key is missing or the network is down.

Firestore collections written by generate_full_learning_plan():
  roadmaps/{email}
  tasks/{email}_{skill}      ← NEW per-skill collection "aiTasks"
  exams/{email}_{skill}      ← NEW per-skill collection "aiExams"
"""

import os
import json
import logging
import time as _time
import requests

logger = logging.getLogger(__name__)

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL   = "llama-3.1-8b-instant"   # fast + free tier friendly

# ─────────────────────────────────────────────────────────────────────────────
# STATIC FALLBACK DATA
# ─────────────────────────────────────────────────────────────────────────────

_ROLE_SKILLS: dict[str, list[str]] = {
    "frontend":     ["html", "css", "javascript", "react", "ui_design"],
    "backend":      ["python", "django", "api_design", "database", "authentication"],
    "fullstack":    ["html", "css", "javascript", "react", "python", "django", "database"],
    "data":         ["python", "pandas", "data_visualization", "statistics", "sql"],
    "cloud":        ["linux", "networking", "aws_basics", "docker", "cloud_security"],
    "cybersecurity":["network_security", "linux", "penetration_testing", "ethical_hacking", "web_security"],
    "ai":           ["python", "machine_learning", "deep_learning", "nlp", "model_deployment"],
    "mobile":       ["react_native", "dart", "flutter", "mobile_ui", "app_deployment"],
    "devops":       ["linux", "docker", "kubernetes", "ci_cd", "monitoring"],
}

_FALLBACK_TASKS: dict[str, list[str]] = {
    "html":             ["Learn semantic HTML tags", "Build a basic webpage layout", "Create forms with validation", "Add tables and lists", "Use meta tags correctly", "Build a multi-section landing page", "Practice heading hierarchy", "Use figures and captions", "Embed audio and video", "Build a contact form", "Create a portfolio structure", "Add accessibility attributes", "Use iframes responsibly", "Link stylesheets and scripts", "Validate HTML with W3C tools"],
    "css":              ["Understand the box model", "Practice Flexbox layouts", "Build a CSS Grid page", "Create hover animations", "Style forms and buttons", "Add CSS variables", "Build a responsive navbar", "Use media queries", "Create card components", "Add transitions and transforms", "Style a hero section", "Implement a dark mode toggle", "Use pseudo-classes & pseudo-elements", "Build a CSS-only dropdown", "Optimize CSS with BEM naming"],
    "javascript":       ["Understand variables and types", "Practice loops and conditionals", "Write functions and arrow functions", "Work with arrays and objects", "Use DOM manipulation", "Handle events", "Fetch data with fetch API", "Learn async/await", "Use localStorage", "Build a to-do app", "Understand closures", "Use ES6 modules", "Handle errors with try/catch", "Implement debounce & throttle", "Write unit tests with Jest"],
    "react":            ["Set up a React project", "Understand JSX syntax", "Create functional components", "Use useState hook", "Use useEffect hook", "Pass and validate props", "Build a form with controlled inputs", "Fetch data from an API", "Implement React Router", "Use Context API", "Build a CRUD app", "Lift state to parent", "Add loading and error states", "Optimize with useMemo", "Deploy to Vercel"],
    "python":           ["Learn Python syntax basics", "Understand lists and dictionaries", "Write functions and lambdas", "Use OOP principles", "Work with files and I/O", "Handle exceptions", "Use list comprehensions", "Work with modules and packages", "Use the requests library", "Write unit tests", "Understand decorators", "Work with datetime module", "Use regular expressions", "Build a CLI app", "Publish a package to PyPI"],
    "django":           ["Set up a Django project", "Create models and run migrations", "Write views and URL patterns", "Use Django admin", "Build REST APIs with DRF", "Add JWT authentication", "Use serializers", "Order and filter querysets", "Write model tests", "Add pagination", "Use signals", "Implement file uploads", "Cache with Redis", "Deploy to Heroku", "Write API documentation"],
    "machine_learning": ["Understand ML types", "Load datasets with pandas", "Visualize with matplotlib", "Train a linear regression model", "Build a classification model", "Evaluate with confusion matrix", "Use cross-validation", "Feature engineering basics", "Handle missing data", "Train a decision tree", "Use random forests", "Tune hyperparameters", "Save models with pickle", "Build a simple pipeline", "Deploy model as an API"],
}

_DEFAULT_TASKS_TEMPLATE = [
    "Learn the fundamentals of {skill}",
    "Set up the development environment for {skill}",
    "Follow an official tutorial on {skill}",
    "Build a small demo project using {skill}",
    "Study common patterns in {skill}",
    "Read the official documentation for {skill}",
    "Watch a video course on {skill}",
    "Practice with coding exercises on {skill}",
    "Solve 3 problems related to {skill}",
    "Build a real-world mini project with {skill}",
    "Review code examples from GitHub for {skill}",
    "Study best practices in {skill}",
    "Explore advanced features of {skill}",
    "Write notes summarizing what you learned about {skill}",
    "Take a self-assessment quiz on {skill}",
]

_FALLBACK_MCQ: dict[str, list[dict]] = {
    "html": [
        {"question": "What does HTML stand for?", "options": ["HyperText Markup Language", "HighText Machine Language", "HyperText Multilink Language", "None"], "answer": "HyperText Markup Language"},
        {"question": "Which tag defines a hyperlink?", "options": ["<a>", "<link>", "<href>", "<url>"], "answer": "<a>"},
        {"question": "Which attribute specifies the destination of a link?", "options": ["href", "src", "rel", "link"], "answer": "href"},
        {"question": "Which tag is used for the largest heading?", "options": ["<h1>", "<h6>", "<heading>", "<head>"], "answer": "<h1>"},
        {"question": "What does the <br> tag do?", "options": ["Inserts a line break", "Bold text", "Inserts a border", "Creates a button"], "answer": "Inserts a line break"},
        {"question": "Which tag creates an unordered list?", "options": ["<ul>", "<ol>", "<li>", "<list>"], "answer": "<ul>"},
        {"question": "What attribute makes an input required?", "options": ["required", "mandatory", "validate", "must"], "answer": "required"},
        {"question": "Which element represents the document body?", "options": ["<body>", "<main>", "<content>", "<div>"], "answer": "<body>"},
        {"question": "What is semantic HTML?", "options": ["Using tags that convey meaning", "Tags with inline styles", "HTML with JavaScript", "HTML without CSS"], "answer": "Using tags that convey meaning"},
        {"question": "Which tag embeds an image?", "options": ["<img>", "<picture>", "<image>", "<src>"], "answer": "<img>"},
        {"question": "What does doctype declaration do?", "options": ["Tells browser the HTML version", "Declares variables", "Starts a document", "Defines CSS"], "answer": "Tells browser the HTML version"},
        {"question": "Which tag creates a table row?", "options": ["<tr>", "<td>", "<th>", "<table>"], "answer": "<tr>"},
        {"question": "What is the correct use of <alt> in an image?", "options": ["Accessibility text for the image", "Image title", "Image link", "Image source"], "answer": "Accessibility text for the image"},
        {"question": "Which form element creates a dropdown?", "options": ["<select>", "<input>", "<option>", "<dropdown>"], "answer": "<select>"},
        {"question": "What does the <meta charset> tag specify?", "options": ["Character encoding", "Page description", "Author name", "Viewport settings"], "answer": "Character encoding"},
    ],
    "python": [
        {"question": "Which keyword defines a function in Python?", "options": ["def", "func", "function", "lambda"], "answer": "def"},
        {"question": "Which data type is mutable?", "options": ["list", "tuple", "str", "int"], "answer": "list"},
        {"question": "What does len() return?", "options": ["Length of an object", "Last element", "Type of object", "None"], "answer": "Length of an object"},
        {"question": "How do you start a comment in Python?", "options": ["#", "//", "/*", "--"], "answer": "#"},
        {"question": "What is the output of print(type([]))?", "options": ["<class 'list'>", "<class 'array'>", "list", "Array"], "answer": "<class 'list'>"},
        {"question": "Which operator is used for exponentiation?", "options": ["**", "^", "^^", "exp"], "answer": "**"},
        {"question": "What is a lambda function?", "options": ["Anonymous function", "Class method", "Built-in function", "Recursive function"], "answer": "Anonymous function"},
        {"question": "Which method adds an element to a list?", "options": ["append()", "add()", "insert()", "push()"], "answer": "append()"},
        {"question": "What does 'pass' do in Python?", "options": ["Does nothing", "Continues loop", "Exits function", "Prints empty line"], "answer": "Does nothing"},
        {"question": "How do you open a file in Python?", "options": ["open()", "file()", "read()", "fopen()"], "answer": "open()"},
        {"question": "Which is not a Python data type?", "options": ["char", "str", "int", "float"], "answer": "char"},
        {"question": "What is the result of 5 // 2?", "options": ["2", "2.5", "3", "1"], "answer": "2"},
        {"question": "Which keyword is used for inheritance?", "options": ["class Child(Parent)", "extends", "inherit", "super"], "answer": "class Child(Parent)"},
        {"question": "What does strip() do?", "options": ["Removes whitespace", "Splits string", "Reverses string", "Lowercases string"], "answer": "Removes whitespace"},
        {"question": "Which module handles regular expressions?", "options": ["re", "regex", "pattern", "string"], "answer": "re"},
    ],
}

_DEFAULT_MCQ_TEMPLATE = [
    {"question": "What is the primary purpose of {skill}?", "options": ["Building software applications", "Managing databases only", "Operating hardware", "Network configuration"], "answer": "Building software applications"},
    {"question": "Which tool is commonly used with {skill}?", "options": ["VS Code", "Microsoft Word", "Excel", "Photoshop"], "answer": "VS Code"},
    {"question": "What type of developers use {skill} most?", "options": ["Software developers", "Graphic designers", "Network engineers", "Database administrators"], "answer": "Software developers"},
    {"question": "What is a best practice when using {skill}?", "options": ["Write clean, documented code", "Avoid testing", "Use hardcoded values", "Skip version control"], "answer": "Write clean, documented code"},
    {"question": "Which concept is most important to learn first in {skill}?", "options": ["Fundamentals and syntax", "Advanced patterns", "Deployment", "CI/CD pipelines"], "answer": "Fundamentals and syntax"},
    {"question": "Where can you practice {skill}?", "options": ["Online coding platforms", "Social media", "Spreadsheets", "Email clients"], "answer": "Online coding platforms"},
    {"question": "What does mastering {skill} enable you to build?", "options": ["Real-world applications", "Only static pages", "Hardware drivers", "Physical devices"], "answer": "Real-world applications"},
    {"question": "Which phase comes after learning {skill} basics?", "options": ["Building projects", "Forgetting concepts", "Switching to a different field", "Ignoring documentation"], "answer": "Building projects"},
    {"question": "What is version control in the context of {skill}?", "options": ["Tracking code changes with tools like Git", "Versioning documents in Word", "Numbering software releases only", "Managing dependencies"], "answer": "Tracking code changes with tools like Git"},
    {"question": "Why is testing important in {skill}?", "options": ["Ensures code correctness", "Increases file size", "Slows development", "Replaces documentation"], "answer": "Ensures code correctness"},
    {"question": "Which skill complements {skill} most?", "options": ["Problem-solving", "Cooking", "Carpentry", "Marketing only"], "answer": "Problem-solving"},
    {"question": "What is refactoring in {skill}?", "options": ["Improving code without changing behavior", "Rewriting in another language", "Deleting unused files", "Deploying to production"], "answer": "Improving code without changing behavior"},
    {"question": "What does debugging mean in {skill}?", "options": ["Finding and fixing errors", "Adding new features", "Writing documentation", "Deploying updates"], "answer": "Finding and fixing errors"},
    {"question": "Which resource is best for learning {skill}?", "options": ["Official documentation", "Social media posts", "Random blogs", "Outdated textbooks"], "answer": "Official documentation"},
    {"question": "What is a project in {skill} used for?", "options": ["Applying learned concepts", "Only theory practice", "Reading code", "Watching tutorials"], "answer": "Applying learned concepts"},
]


# ─────────────────────────────────────────────────────────────────────────────
# GROQ HTTP HELPER
# ─────────────────────────────────────────────────────────────────────────────

def _call_groq(system_prompt: str, user_prompt: str, timeout: int = 30) -> str | None:
    """
    Call GROQ chat completions and return the raw text response.
    Returns None on any failure.
    """
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key:
        logger.info("GROQ_API_KEY not set — using fallback content")
        return None

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": user_prompt},
        ],
        "temperature": 0.4,
        "max_tokens":  2048,
    }

    try:
        resp = requests.post(GROQ_API_URL, headers=headers, json=payload, timeout=timeout)
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"].strip()
    except requests.exceptions.Timeout:
        logger.warning("GROQ API timed out")
    except requests.exceptions.RequestException as exc:
        logger.error("GROQ API request failed: %s", exc)
    except (KeyError, IndexError, ValueError) as exc:
        logger.error("GROQ API response parse error: %s", exc)
    return None


def _parse_json(text: str) -> list | dict | None:
    """Strip markdown fences and parse JSON."""
    if not text:
        return None
    text = text.strip()
    if text.startswith("```"):
        parts = text.split("```")
        text = parts[1] if len(parts) > 1 else text
        if text.startswith("json"):
            text = text[4:]
        text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Try to extract first JSON array or object
        for start, end in [("[", "]"), ("{", "}")]:
            si = text.find(start)
            ei = text.rfind(end)
            if si != -1 and ei != -1 and ei > si:
                try:
                    return json.loads(text[si:ei + 1])
                except json.JSONDecodeError:
                    pass
    return None


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC: GENERATE ROADMAP
# ─────────────────────────────────────────────────────────────────────────────

_ROADMAP_SYSTEM = (
    "You are an expert software engineering educator. "
    "Respond ONLY with a valid JSON array of skill name strings. "
    "No explanation, no markdown, no extra text."
)

_ROADMAP_USER = (
    "Generate an ordered list of 5-7 core skills a student must learn to become a {role}. "
    "Return ONLY a JSON array of short skill names in lowercase with underscores. "
    'Example: ["html", "css", "javascript", "react", "typescript"]'
)


def generate_roadmap(role: str) -> list[str]:
    """
    Return an ordered list of skill names for the given role.
    Falls back to ROLE_SKILLS constants if GROQ is unavailable.
    """
    role = (role or "").strip()
    role_lower = role.lower().replace(" ", "_")

    raw = _call_groq(_ROADMAP_SYSTEM, _ROADMAP_USER.format(role=role))
    if raw:
        parsed = _parse_json(raw)
        if isinstance(parsed, list) and all(isinstance(s, str) for s in parsed):
            logger.info("GROQ roadmap for '%s': %s", role, parsed)
            return [s.strip().lower().replace(" ", "_") for s in parsed if s.strip()]

    # fallback: try known roles
    for key in _ROLE_SKILLS:
        if key in role_lower or role_lower in key:
            return _ROLE_SKILLS[key]

    # last resort: generic
    return ["fundamentals", "core_concepts", "hands_on_practice", "project_building", "advanced_topics"]


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC: GENERATE TASKS
# ─────────────────────────────────────────────────────────────────────────────

_TASKS_SYSTEM = (
    "You are a software engineering educator creating study plans. "
    "Respond ONLY with a valid JSON array of exactly 15 task strings. "
    "No explanation, no markdown, no extra text."
)

_TASKS_USER = (
    "Generate exactly 15 specific, actionable learning tasks for a student studying: {skill}. "
    "Each task should be a short sentence (5-10 words). "
    'Return ONLY a JSON array. Example: ["Learn the basic syntax", "Build a demo project", ...]'
)


def generate_tasks(skill: str) -> list[str]:
    """
    Return a list of 15 learning tasks for the given skill.
    Falls back to templates if GROQ is unavailable.
    """
    skill = (skill or "").strip()

    raw = _call_groq(_TASKS_SYSTEM, _TASKS_USER.format(skill=skill))
    if raw:
        parsed = _parse_json(raw)
        if isinstance(parsed, list) and len(parsed) >= 5:
            tasks = [str(t).strip() for t in parsed if str(t).strip()][:15]
            logger.info("GROQ tasks for '%s': %d tasks", skill, len(tasks))
            return tasks

    # fallback
    if skill in _FALLBACK_TASKS:
        return _FALLBACK_TASKS[skill]
    return [t.format(skill=skill) for t in _DEFAULT_TASKS_TEMPLATE]


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC: GENERATE EXAM (MCQ)
# ─────────────────────────────────────────────────────────────────────────────

_EXAM_SYSTEM = (
    "You are a software engineering exam creator. "
    "Respond ONLY with a valid JSON array of MCQ question objects. "
    "No explanation, no markdown, no extra text."
)

_EXAM_USER = (
    "Generate exactly 15 multiple-choice questions to test knowledge of: {skill}. "
    "Each question object must have: question (string), options (array of 4 strings), answer (string matching one option exactly). "
    'Return ONLY a JSON array. Example: [{{"question": "What is X?", "options": ["A","B","C","D"], "answer": "A"}}]'
)


def generate_exam(skill: str) -> list[dict]:
    """
    Return 15 MCQ questions for the given skill.
    Falls back to templates if GROQ is unavailable.
    """
    skill = (skill or "").strip()

    raw = _call_groq(_EXAM_SYSTEM, _EXAM_USER.format(skill=skill))
    if raw:
        parsed = _parse_json(raw)
        if isinstance(parsed, list) and len(parsed) >= 5:
            questions = []
            for q in parsed[:15]:
                if not isinstance(q, dict):
                    continue
                opts = q.get("options", [])
                ans  = str(q.get("answer", "")).strip()
                if len(opts) >= 4 and ans in opts:
                    questions.append({
                        "question": str(q.get("question", "")).strip(),
                        "options":  [str(o).strip() for o in opts[:4]],
                        "answer":   ans,
                    })
            if len(questions) >= 5:
                logger.info("GROQ exam for '%s': %d questions", skill, len(questions))
                return questions

    # fallback
    if skill in _FALLBACK_MCQ:
        return _FALLBACK_MCQ[skill]
    return [
        {k: (v.format(skill=skill) if isinstance(v, str) else v)
         for k, v in q.items()}
        for q in _DEFAULT_MCQ_TEMPLATE
    ]


# ─────────────────────────────────────────────────────────────────────────────
# ORCHESTRATOR: GENERATE FULL LEARNING PLAN + SAVE TO FIRESTORE
# ─────────────────────────────────────────────────────────────────────────────

def generate_full_learning_plan(email: str, role: str, db) -> dict:
    """
    1. Generate roadmap (skill list)
    2. For each skill: generate tasks + exam
    3. Save everything to Firestore
    4. Return summary dict

    Firestore writes:
      roadmaps/{email}
      aiTasks/{email}_{skill}
      aiExams/{email}_{skill}
    """
    email = (email or "").strip().lower()
    role  = (role  or "").strip()

    if not email or not role:
        return {"error": "email and role are required"}

    ts = int(_time.time())

    # ── 1. Roadmap ──────────────────────────────────────────────────────────
    logger.info("Generating AI roadmap for %s (%s)...", email, role)
    skills = generate_roadmap(role)

    db.collection("roadmaps").document(email).set({
        "email":       email,
        "role":        role.lower(),
        "skills":      skills,
        "aiGenerated": True,
        "createdAt":   ts,
    })

    # ── 2. Clear stale task queue ────────────────────────────────────────────
    db.collection("tasks").document(email).delete()

    # ── 3. Per-skill tasks + exams ──────────────────────────────────────────
    skill_results = []
    for skill in skills:
        logger.info("  Generating tasks + exam for skill: %s", skill)

        tasks = generate_tasks(skill)
        exam  = generate_exam(skill)
        doc_key = f"{email}_{skill}"

        db.collection("tasks").document(doc_key).set({
            "email":     email,
            "skill":     skill,
            "tasks":     tasks,
            "completed": [],
            "status":    "pending",
            "createdAt": ts,
        })

        db.collection("exams").document(doc_key).set({
            "email":    email,
            "skill":    skill,
            "questions": exam,
            "status":   "not_attempted",
            "attempts": 0,
            "passed":   False,
            "score":    0,
            "createdAt": ts,
        })

        skill_results.append({
            "skill":      skill,
            "totalTasks": len(tasks),
            "totalMCQs":  len(exam),
        })

    logger.info("Learning plan complete for %s: %d skills", email, len(skills))

    return {
        "message":     "Learning plan generated successfully",
        "email":       email,
        "role":        role,
        "totalSkills": len(skills),
        "skills":      skill_results,
    }
