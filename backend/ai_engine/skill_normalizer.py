"""Curated versioned skill taxonomy, alias normalization, and anti-false-positive metadata."""
from typing import Dict, List, Optional

TAXONOMY_VERSION = "1.0.0"

# Format: canonical_name -> {category, aliases, case_sensitive_aliases, context_required}
SKILL_TAXONOMY: Dict[str, Dict] = {
    # Programming
    "Python": {"category": "programming", "aliases": ["python3", "py"]},
    "Java": {"category": "programming", "aliases": ["core java", "java se", "java ee", "jdk"]},
    "C": {"category": "programming", "aliases": [], "strict_token": True},
    "C++": {"category": "programming", "aliases": ["cpp", "c plus plus"]},
    "C#": {"category": "programming", "aliases": ["csharp", "c sharp"]},
    ".NET": {"category": "backend", "aliases": ["dotnet", ".net core", "asp.net", "asp.net core"]},
    "JavaScript": {"category": "programming", "aliases": ["js", "ecmascript", "es6"]},
    "TypeScript": {"category": "programming", "aliases": ["ts"]},
    "R": {"category": "programming", "aliases": ["r programming", "r language"], "strict_token": True},
    "Go": {"category": "programming", "aliases": ["golang"], "strict_token": True},
    "Rust": {"category": "programming", "aliases": ["rustlang"]},
    "Kotlin": {"category": "programming", "aliases": []},
    "Swift": {"category": "programming", "aliases": []},
    "PHP": {"category": "programming", "aliases": []},
    "SQL": {"category": "programming", "aliases": ["structured query language"]},
    "Ruby": {"category": "programming", "aliases": []},
    "Scala": {"category": "programming", "aliases": []},
    "MATLAB": {"category": "programming", "aliases": []},
    "Bash": {"category": "programming", "aliases": ["shell scripting", "shell script"]},
    # AI & Machine Learning
    "Machine Learning": {"category": "ai_ml", "aliases": ["ml"], "case_sensitive_aliases": ["ML"]},
    "Deep Learning": {"category": "ai_ml", "aliases": ["dl"], "case_sensitive_aliases": ["DL"]},
    "Natural Language Processing": {"category": "ai_ml", "aliases": ["nlp"], "case_sensitive_aliases": []},
    "Computer Vision": {"category": "ai_ml", "aliases": ["cv"], "case_sensitive_aliases": ["CV"]},
    "Generative AI": {"category": "ai_ml", "aliases": ["gen ai", "genai"]},
    "LLMs": {"category": "ai_ml", "aliases": ["llm", "large language models", "large language model"]},
    "RAG": {"category": "ai_ml", "aliases": ["retrieval augmented generation", "retrieval-augmented generation"], "case_sensitive_aliases": ["RAG"]},
    "TensorFlow": {"category": "ai_ml", "aliases": ["tensor flow", "tf2"]},
    "PyTorch": {"category": "ai_ml", "aliases": ["torch"]},
    "Keras": {"category": "ai_ml", "aliases": []},
    "Scikit-learn": {"category": "ai_ml", "aliases": ["sklearn", "scikit learn", "sci-kit learn"]},
    "OpenCV": {"category": "ai_ml", "aliases": ["cv2", "open cv"]},
    "Hugging Face": {"category": "ai_ml", "aliases": ["huggingface", "hf transformers"]},
    "LangChain": {"category": "ai_ml", "aliases": ["lang chain"]},
    "Transformers": {"category": "ai_ml", "aliases": ["sentence transformers", "sentence-transformers"]},
    "XGBoost": {"category": "ai_ml", "aliases": ["xg boost"]},
    "LightGBM": {"category": "ai_ml", "aliases": []},
    "spaCy": {"category": "ai_ml", "aliases": ["spacy"]},
    "NLTK": {"category": "ai_ml", "aliases": []},
    "SHAP": {"category": "ai_ml", "aliases": []},
    "Prompt Engineering": {"category": "ai_ml", "aliases": []},
    "Fine-Tuning": {"category": "ai_ml", "aliases": ["fine tuning", "lora", "qlora"]},
    # Data Science
    "Pandas": {"category": "data_science", "aliases": []},
    "NumPy": {"category": "data_science", "aliases": ["numpy"]},
    "Matplotlib": {"category": "data_science", "aliases": []},
    "Seaborn": {"category": "data_science", "aliases": []},
    "Plotly": {"category": "data_science", "aliases": []},
    "Power BI": {"category": "data_science", "aliases": ["powerbi"]},
    "Tableau": {"category": "data_science", "aliases": []},
    "Statistics": {"category": "data_science", "aliases": ["statistical modeling", "statistical analysis"]},
    "Data Analysis": {"category": "data_science", "aliases": ["data analytics", "exploratory data analysis", "eda"]},
    "Data Visualization": {"category": "data_science", "aliases": ["data viz"]},
    "Feature Engineering": {"category": "data_science", "aliases": []},
    "Data Cleaning": {"category": "data_science", "aliases": ["data preprocessing", "data wrangling"]},
    "Apache Spark": {"category": "data_science", "aliases": ["pyspark", "spark"]},
    "ETL": {"category": "data_science", "aliases": ["etl pipelines"], "case_sensitive_aliases": ["ETL"]},
    "Excel": {"category": "data_science", "aliases": ["microsoft excel", "ms excel"]},
    "A/B Testing": {"category": "data_science", "aliases": ["ab testing"]},
    "Time Series": {"category": "data_science", "aliases": ["time series forecasting"]},
    # Frontend
    "HTML": {"category": "frontend", "aliases": ["html5"]},
    "CSS": {"category": "frontend", "aliases": ["css3"]},
    "React": {"category": "frontend", "aliases": ["reactjs", "react.js", "react js"], "verb_guard": True},
    "Next.js": {"category": "frontend", "aliases": ["nextjs", "next js"]},
    "Angular": {"category": "frontend", "aliases": ["angularjs", "angular.js"]},
    "Vue.js": {"category": "frontend", "aliases": ["vuejs", "vue"]},
    "Svelte": {"category": "frontend", "aliases": ["sveltekit"]},
    "Bootstrap": {"category": "frontend", "aliases": []},
    "Tailwind CSS": {"category": "frontend", "aliases": ["tailwindcss", "tailwind"]},
    "Redux": {"category": "frontend", "aliases": ["redux toolkit", "rtk"]},
    "Zustand": {"category": "frontend", "aliases": []},
    "Vite": {"category": "frontend", "aliases": []},
    "Webpack": {"category": "frontend", "aliases": []},
    "React Query": {"category": "frontend", "aliases": ["tanstack query", "tanstack react query"]},
    "Framer Motion": {"category": "frontend", "aliases": []},
    "Material UI": {"category": "frontend", "aliases": ["mui"]},
    "shadcn/ui": {"category": "frontend", "aliases": ["shadcn"]},
    "GraphQL": {"category": "backend", "aliases": ["graph ql"]},
    # Backend
    "Django": {"category": "backend", "aliases": []},
    "Django REST Framework": {"category": "backend", "aliases": ["drf", "django rest"]},
    "Flask": {"category": "backend", "aliases": []},
    "FastAPI": {"category": "backend", "aliases": ["fast api"]},
    "Node.js": {"category": "backend", "aliases": ["nodejs", "node js"]},
    "Express.js": {"category": "backend", "aliases": ["expressjs", "express"]},
    "NestJS": {"category": "backend", "aliases": ["nest.js"]},
    "Spring Boot": {"category": "backend", "aliases": ["springboot"]},
    "Spring": {"category": "backend", "aliases": ["spring framework", "spring mvc"]},
    "REST APIs": {"category": "backend", "aliases": ["rest api", "restful api", "restful apis", "restful services"]},
    "Microservices": {"category": "backend", "aliases": ["microservice architecture"]},
    "Celery": {"category": "backend", "aliases": []},
    "WebSockets": {"category": "backend", "aliases": ["websocket", "socket.io"]},
    "gRPC": {"category": "backend", "aliases": []},
    "Laravel": {"category": "backend", "aliases": []},
    "Ruby on Rails": {"category": "backend", "aliases": ["rails"]},
    # Databases
    "MySQL": {"category": "database", "aliases": ["my sql"]},
    "PostgreSQL": {"category": "database", "aliases": ["postgres", "psql", "pgvector"]},
    "MongoDB": {"category": "database", "aliases": ["mongo", "mongo db"]},
    "SQLite": {"category": "database", "aliases": ["sqlite3"]},
    "Redis": {"category": "database", "aliases": []},
    "Firebase": {"category": "database", "aliases": ["firestore"]},
    "Supabase": {"category": "database", "aliases": []},
    "Oracle": {"category": "database", "aliases": ["oracle db", "pl/sql"]},
    "Microsoft SQL Server": {"category": "database", "aliases": ["sql server", "mssql"]},
    "Elasticsearch": {"category": "database", "aliases": ["elastic search"]},
    "DynamoDB": {"category": "database", "aliases": ["dynamo db"]},
    "Cassandra": {"category": "database", "aliases": []},
    # Cloud & DevOps
    "AWS": {"category": "cloud_devops", "aliases": ["amazon web services", "ec2", "s3", "aws lambda", "sagemaker"]},
    "Azure": {"category": "cloud_devops", "aliases": ["microsoft azure"]},
    "Google Cloud": {"category": "cloud_devops", "aliases": ["gcp", "google cloud platform", "bigquery"]},
    "Docker": {"category": "cloud_devops", "aliases": ["dockerfile", "docker compose", "docker-compose"]},
    "Kubernetes": {"category": "cloud_devops", "aliases": ["k8s"]},
    "Terraform": {"category": "cloud_devops", "aliases": []},
    "Git": {"category": "cloud_devops", "aliases": []},
    "GitHub": {"category": "cloud_devops", "aliases": ["github actions"]},
    "GitLab": {"category": "cloud_devops", "aliases": ["gitlab ci"]},
    "Linux": {"category": "cloud_devops", "aliases": ["ubuntu", "centos", "debian"]},
    "Jenkins": {"category": "cloud_devops", "aliases": []},
    "CI/CD": {"category": "cloud_devops", "aliases": ["ci cd", "continuous integration", "continuous deployment", "cicd"]},
    "Nginx": {"category": "cloud_devops", "aliases": []},
    "Prometheus": {"category": "cloud_devops", "aliases": []},
    "Grafana": {"category": "cloud_devops", "aliases": []},
    "MLflow": {"category": "cloud_devops", "aliases": []},
    "Airflow": {"category": "cloud_devops", "aliases": ["apache airflow"]},
    "Kafka": {"category": "cloud_devops", "aliases": ["apache kafka"]},
    "Vercel": {"category": "cloud_devops", "aliases": []},
    "Render": {"category": "cloud_devops", "aliases": []},
    # Tools & Testing
    "Jira": {"category": "tools", "aliases": []},
    "Postman": {"category": "tools", "aliases": []},
    "Pytest": {"category": "tools", "aliases": ["pytest-django"]},
    "Jest": {"category": "tools", "aliases": []},
    "Playwright": {"category": "tools", "aliases": []},
    "Selenium": {"category": "tools", "aliases": []},
    "Cypress": {"category": "tools", "aliases": []},
    "Jupyter": {"category": "tools", "aliases": ["jupyter notebook", "jupyterlab"]},
    "VS Code": {"category": "tools", "aliases": ["vscode", "visual studio code"]},
    "Figma": {"category": "tools", "aliases": []},
    "Unit Testing": {"category": "tools", "aliases": ["automated testing"]},
    "OAuth": {"category": "tools", "aliases": ["oauth2", "oauth 2.0", "jwt"]},
    # Professional
    "Agile": {"category": "professional", "aliases": ["scrum", "kanban"]},
    "Communication": {"category": "professional", "aliases": ["technical communication", "written communication"]},
    "Leadership": {"category": "professional", "aliases": ["team leadership"]},
    "Problem Solving": {"category": "professional", "aliases": ["problem-solving"]},
    "Project Management": {"category": "professional", "aliases": []},
    "System Design": {"category": "professional", "aliases": []},
    "Data Structures & Algorithms": {"category": "professional", "aliases": ["dsa", "data structures", "algorithms"]},
    "Object-Oriented Programming": {"category": "professional", "aliases": ["oop", "oops"]},
}

# Build lowercase lookup map for normalization
_ALIAS_TO_CANONICAL: Dict[str, str] = {}
for canonical, meta in SKILL_TAXONOMY.items():
    _ALIAS_TO_CANONICAL[canonical.lower()] = canonical
    for alias in meta.get("aliases", []):
        _ALIAS_TO_CANONICAL[alias.lower()] = canonical


def normalize_skill_name(name: str) -> str:
    """Normalize a raw skill name or alias to its canonical taxonomy name if known."""
    if not name:
        return ""
    cleaned = name.strip()
    return _ALIAS_TO_CANONICAL.get(cleaned.lower(), cleaned)


def get_skill_category(canonical_name: str) -> str:
    meta = SKILL_TAXONOMY.get(canonical_name)
    if meta:
        return meta["category"]
    normalized = normalize_skill_name(canonical_name)
    return SKILL_TAXONOMY.get(normalized, {}).get("category", "other")


def get_related_skills_map() -> Dict[str, List[str]]:
    """Related skill clusters for recruiter verification suggestions (never auto-matched)."""
    return {
        "PostgreSQL": ["MySQL", "SQLite", "SQL", "Oracle", "Microsoft SQL Server"],
        "MySQL": ["PostgreSQL", "SQLite", "SQL"],
        "React": ["Next.js", "Vue.js", "Angular", "JavaScript", "TypeScript"],
        "Next.js": ["React", "TypeScript"],
        "Django": ["Flask", "FastAPI", "Django REST Framework", "Python"],
        "FastAPI": ["Flask", "Django", "Python"],
        "PyTorch": ["TensorFlow", "Keras", "Deep Learning"],
        "TensorFlow": ["PyTorch", "Keras", "Deep Learning"],
        "AWS": ["Azure", "Google Cloud"],
        "Azure": ["AWS", "Google Cloud"],
        "Google Cloud": ["AWS", "Azure"],
        "Docker": ["Kubernetes", "CI/CD"],
    }


def find_related_skill(required_skill: str, candidate_skills: List[str]) -> Optional[str]:
    norm_req = normalize_skill_name(required_skill)
    related_candidates = get_related_skills_map().get(norm_req, [])
    cand_set = {normalize_skill_name(s) for s in candidate_skills}
    for rel in related_candidates:
        if rel in cand_set and rel != norm_req:
            return rel
    return None
