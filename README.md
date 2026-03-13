# 배드민턴 기록 인증 서비스

## 시작 방법

### 1. MySQL 실행 (Docker)
```bash
docker-compose up -d
```

### 2. 백엔드 실행
```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```

### 3. 프론트엔드 실행
```bash
cd frontend
npm install
npm run dev
```

- 백엔드: http://localhost:4000
- 프론트엔드: http://localhost:3000

## 기술 스택
- Backend: NestJS + TypeScript + TypeORM + MySQL
- Frontend: Next.js 14 + TypeScript + Tailwind CSS
- OCR: Mock 구현 (인터페이스 기반, 추후 교체 가능)
