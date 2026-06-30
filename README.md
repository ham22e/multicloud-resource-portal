# Multi Cloud Resource Portal

NCP(Naver Cloud Platform)와 KT Cloud의 인프라 리소스를 한 화면에서 조회하고 프로비저닝하는 웹 포털입니다. 여러 클라우드 계정을 등록해두고 즉시 전환하며, 리소스 구성을 Excel로 주고받을 수 있습니다.

## 핵심 기능

- **멀티클라우드 리소스 관리**: NCP와 KT Cloud의 VPC·서버·스토리지·로드밸런서·ACG/방화벽·DB 등을 조회하고 생성합니다.
- **리소스 타입 스위처 & 즐겨찾기**: 리소스 종류를 빠르게 전환하고, 자주 쓰는 항목을 즐겨찾기로 고정합니다.
- **계정 즉시 전환**: 등록한 여러 클라우드 계정을 상단에서 바로 바꿔가며 작업합니다.
- **Excel 입출력**: 현재 리소스 구성을 Excel로 내보내고, 작성한 Excel로 일괄 프로비저닝합니다. 양식 예시는 [`example/`](./example) 폴더의 샘플 파일을 참고하세요.

## 아키텍처

```mermaid
flowchart LR
    User[사용자] --> FE["프론트엔드<br/>React + Vite (Nginx)"]
    FE -->|"/api/*"| BE["백엔드<br/>Flask (Gunicorn)"]
    BE --> DB[("MySQL<br/>사용자·암호화된 계정 정보")]
    BE --> NCP["ncp_service<br/>NCP OpenAPI"]
    BE --> KTC["ktc_service<br/>KT Cloud OpenAPI"]
    NCP --> NCPCloud[(Naver Cloud Platform)]
    KTC --> KTCloud[(KT Cloud)]
```

요청은 프론트엔드의 `/api/*` 경로로 들어와 Flask 라우터를 거치고, `ncp_service` / `ktc_service`가 각 벤더의 OpenAPI 규격(서명·토큰)에 맞춰 실제 클라우드로 호출을 전달합니다.

## 보안 설계

- **자격 증명 암호화**: 클라우드 Access/Secret Key와 KT Cloud ID/PW는 **Fernet 대칭키**로 암호화하여 DB에 저장합니다. 평문은 저장하지 않으며, 호출 시점에만 복호화합니다. (`models.py`의 `set_keys` / `get_keys`)
- **암호화 키 환경 주입**: `ENCRYPTION_KEY`, `SECRET_KEY` 등 민감 값은 코드가 아닌 환경 변수(`.env`)로 주입합니다.
- **사용자별 파일 격리**: 업로드한 Excel, 발급된 `.pem` 키 등은 `files/{사용자}/...` 경로로 분리 저장하고, 다운로드 시 경로 탈출을 차단합니다. (`common/file_manager.py`)
- **비밀번호 해시**: 사용자 비밀번호는 Werkzeug 해시(`generate_password_hash`, pbkdf2)로 저장합니다.
- **세션 보안**: `HttpOnly` / `SameSite=Lax` 쿠키, 60분 세션 만료.

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| 백엔드 | Python, Flask, SQLAlchemy, Flask-Migrate, APScheduler, Gunicorn |
| 프론트엔드 | React, TypeScript, Vite, React Router, TanStack Query |
| 데이터베이스 | MySQL |
| 보안 | cryptography(Fernet), Werkzeug 비밀번호 해시 |
| 인프라 | Docker, Docker Compose, Nginx |

## 실행 방법

### Docker Compose (권장)

```bash
cp .env.example .env       # 값 채우기 (아래 환경 변수 참고)
docker compose up -d --build
```

`docker compose`는 MySQL(`db`)·백엔드(`portal-backend`)·프론트엔드(`portal-frontend`)를 함께 띄웁니다.

- 프론트엔드: `http://localhost` (80)
- 백엔드 API: `http://localhost:8000`

DB가 준비되면(백엔드가 자동으로 대기), 최초 1회 스키마를 생성합니다.

```bash
docker exec -it portal-backend flask db init
docker exec -it portal-backend flask db migrate -m "init"
docker exec -it portal-backend flask db upgrade
```

이어서 슈퍼관리자 계정을 생성합니다.

```bash
docker exec -it portal-backend flask seed-superadmin   # SUPERADMIN_PASSWORD 환경변수 필요
```

### 로컬 개발

```bash
# 백엔드
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
flask run

# 프론트엔드
cd front && npm install && npm run dev
```

### 환경 변수

| 변수 | 설명 | 필수 |
| --- | --- | --- |
| `MYSQL_ROOT_PASSWORD` | MySQL 컨테이너 root 비밀번호 | compose 시 |
| `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` | MySQL 초기 DB·계정 (DATABASE_URL과 일치) | compose 시 |
| `DATABASE_URL` | 백엔드 DB 접속 URL (`mysql+pymysql://user:pw@db:3306/db`) | ✅ |
| `SECRET_KEY` | Flask 세션 서명 키 | ✅ |
| `ENCRYPTION_KEY` | 자격 증명 암호화용 Fernet 키 (44자 base64) | ✅ |
| `SUPERADMIN_PASSWORD` | `seed-superadmin` 실행 시 사용할 관리자 비밀번호 | seed 시 |
| `LOG_RETENTION_DAYS` | 로그 보관 일수 (기본 7) | – |
| `FILE_RETENTION_DAYS` | 임시 파일(Excel·키) 보관 일수 (기본 7) | – |
| `NCP_API_RATE_PER_SEC` 외 | NCP 호출 속도/타임아웃 튜닝 (기본값 존재) | – |

`ENCRYPTION_KEY`는 다음으로 생성할 수 있습니다.

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

## 프로젝트 구조

```
app.py              Flask 앱 진입점 / 스케줄러 등록
config.py           환경 설정
models.py           사용자·클라우드 계정 모델 (암호화 포함)
routes/             API 라우터 (auth / account / admin / ncp / ktc)
ncp_service/        NCP OpenAPI 연동 로직
ktc_service/        KT Cloud OpenAPI 연동 로직
common/             공통 유틸 (HTTP 클라이언트, rate limiter, 파일 관리)
excel_reader.py     Excel 입출력 파서
front/              React + Vite 프론트엔드
example/            Excel 입출력 양식 샘플
```

## 라이선스

[MIT](./LICENSE)
