/** Who the assistant is on screen. The persona itself lives in ai-service/app/llm.py. */
export const ASSISTANT_PROFILE = {
  name: 'Samir Soupape',
  role: 'Votre mécano de poche',
  /** Served from frontend/public; the bot icon shows until the file exists. */
  avatar: 'assistant/samir-soupape.jpg',
} as const;
