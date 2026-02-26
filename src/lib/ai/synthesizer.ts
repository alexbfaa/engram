// src/lib/ai/synthesizer.ts
import Anthropic from "@anthropic-ai/sdk";
import { MemoryDocumentType, MEMORY_DOCUMENT_TYPES } from "@/lib/types";

const anthropic = new Anthropic();

interface ContentItem {
  text: string;
  author_username: string;
  ai_relevance_score: number | null;
  tweet_created_at: string | null;
}

interface CurrentMemory {
  document_type: MemoryDocumentType;
  content: string;
  version: number;
}

interface MemoryUpdate {
  document_type: MemoryDocumentType;
  content: string;
}

export async function synthesizeMemory(
  projectName: string,
  thesis: string,
  recentContent: ContentItem[],
  currentMemory: CurrentMemory[]
): Promise<MemoryUpdate[]> {
  const contentSummary = recentContent
    .filter((c) => (c.ai_relevance_score || 0) >= 40)
    .slice(0, 30)
    .map((c) => `[@${c.author_username}] ${c.text}`)
    .join("\n\n");

  const currentMemoryText = currentMemory
    .map((m) => {
      const label = MEMORY_DOCUMENT_TYPES.find((d) => d.type === m.document_type)?.label || m.document_type;
      return `### ${label}\n${m.content}`;
    })
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4000,
    messages: [
      {
        role: "user",
        content: `You are an investment research analyst maintaining intelligence documents.

PROJECT: ${projectName}
THESIS: ${thesis}

CURRENT MEMORY DOCUMENTS:
${currentMemoryText || "(No existing memory)"}

NEW CONTENT TO INCORPORATE:
${contentSummary || "(No new content)"}

Update each memory document based on the new content. Be concise but comprehensive.

Document types:
- thesis_status: Is the thesis still valid? What's changed? (2-3 paragraphs)
- key_developments: Major news, announcements, events (bullet points)
- sentiment: Market/social sentiment trends (1-2 paragraphs)
- risks: Emerging risks to the thesis (bullet points)
- opportunities: Potential catalysts or upside (bullet points)
- open_questions: Ongoing uncertainties to monitor - these guide future research (bullet points, phrase as questions)

For open_questions: These are NOT tasks to resolve. They are probabilistic uncertainties that the agent should monitor over time. Add new questions that emerged, keep existing ones that remain unresolved.

Respond with JSON array only:
[{"document_type": "thesis_status", "content": "markdown content..."}]

Include all 6 document types.`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== "text") {
    throw new Error("Unexpected response type from Claude");
  }

  try {
    return JSON.parse(content.text);
  } catch {
    throw new Error("Failed to parse memory synthesis response");
  }
}

export async function generateSearchQueries(
  projectName: string,
  thesis: string,
  openQuestions: string
): Promise<string[]> {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: `You are researching an investment.

PROJECT: ${projectName}
THESIS: ${thesis}

OPEN QUESTIONS:
${openQuestions || "(None yet)"}

Generate 2-3 Twitter search queries that would help find relevant information about this investment or answer the open questions. Focus on finding:
- Recent news or announcements
- Analyst opinions
- Market sentiment

Respond with JSON array of search query strings only:
["query 1", "query 2"]`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== "text") {
    return [`${projectName}`];
  }

  try {
    return JSON.parse(content.text);
  } catch {
    return [`${projectName}`];
  }
}
