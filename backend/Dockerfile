FROM python:3.11-slim

# System libs required by lxml, newspaper3k, pillow (reportlab)
RUN apt-get update && apt-get install -y --no-install-recommends \
        gcc \
        libxml2-dev \
        libxslt1-dev \
        libjpeg-dev \
        zlib1g-dev \
        curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# NLTK corpora used by newspaper3k
RUN python -c "\
import nltk; \
nltk.download('punkt', quiet=True); \
nltk.download('punkt_tab', quiet=True); \
nltk.download('averaged_perceptron_tagger', quiet=True); \
nltk.download('stopwords', quiet=True)"

COPY . .

RUN mkdir -p generated_reports logs

EXPOSE 8000

# Default: FastAPI server.
# Override with `command:` in docker-compose for other services.
CMD ["uvicorn", "app.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
