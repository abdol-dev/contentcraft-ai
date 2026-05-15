# ContentCraft AI

ContentCraft AI is a full-stack AI content generation platform for creating blog posts, YouTube scripts, and Instagram captions with customizable tone and length.

The project includes authentication, protected content generation routes, Swagger API documentation, streaming AI responses, markdown export, content history, and a polished React dashboard UI.

---

## Features

- User authentication with JWT
- Blog post generator
- YouTube script generator
- Instagram caption generator
- AI streaming response support
- Demo mode when no OpenAI API key is configured
- Markdown output
- Markdown download
- Copy-to-clipboard
- Content history
- Dark/light mode
- Swagger/OpenAPI documentation
- Rate limiting
- Clean frontend/backend separation

---

## Tech Stack

### Frontend

- React
- CSS-in-JS styling
- LocalStorage persistence
- Fetch API streaming

### Backend

- Node.js
- Express.js
- MongoDB / Mongoose
- JWT Authentication
- OpenAI SDK
- Swagger UI
- Express Rate Limit

---

## Project Structure

```txt
contentcraft/
├── contentcraft-backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── prompts/
│   │   ├── server.js
│   │   └── swagger.js
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   └── App.js
│   ├── public/
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Installation

### Backend

```bash
cd contentcraft-backend
npm install
npm start
```

### Frontend

```bash
cd frontend
npm install
npm start
```

---

## API Documentation

```txt
http://localhost:5000/api-docs
```

---

## Environment Variables

Create `.env` inside backend:

```env
PORT=5000
JWT_SECRET=your_secret
OPENAI_API_KEY=your_key
```

---

## Main Features

- AI Content Generation
- Streaming Responses
- Protected Routes
- Demo Mode
- Swagger API Docs
- Markdown Download

---

## Future Improvements

- Deployment
- Refresh Tokens
- RAG Integration
- AI Memory
- Better Prompt System

---

## License

MIT