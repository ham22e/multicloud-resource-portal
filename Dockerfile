# multicloud-resource-portal/Dockerfile
FROM python:3.13-slim

ENV PYTHONIOENCODING=utf-8

WORKDIR /app

# 시스템 의존성 설치
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 소스 복사
COPY . .

# 환경 변수 설정
ENV FLASK_APP=app.py

EXPOSE 8000

# 실행 명령
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:8000", "--timeout", "120", "app:app"]
#CMD ["python", "app.py"]