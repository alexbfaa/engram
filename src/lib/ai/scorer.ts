// src/lib/ai/scorer.ts
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic();

interface TweetToScore {
  twitter_id: string;
  text: string;
  author_username: string;
}

interface ScoredTweet {
  twitter_id: string;
  score: number;
  summary: string;
}

export async function scoreTweets(
  tweets: TweetToScore[],
  thesis: string,
  projectName: string
): Promise<ScoredTweet[]> {
  if (tweets.length === 0) return [];

  const tweetList = tweets
    .map((t, i) => `[${i}] @${t.author_username}: ${t.text}`)
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `You are analyzing tweets for investment relevance.

PROJECT: ${projectName}
THESIS: ${thesis}

Score each tweet from 0-100 based on how relevant it is to the investment thesis:
- 80-100: Directly affects thesis (earnings, major news, leadership changes)
- 60-79: Significant signal (sentiment shifts, notable analyst opinions)
- 40-59: Moderately relevant (related news, industry trends)
- 20-39: Tangentially related (mentions the subject but not thesis-relevant)
- 0-19: Noise (routine posts, off-topic, memes)

TWEETS:
${tweetList}

Respond with JSON array only, no other text:
[{"id": "tweet_id", "score": 75, "summary": "One-line explanation of relevance"}]`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== "text") {
    throw new Error("Unexpected response type from Claude");
  }

  try {
    const parsed = JSON.parse(content.text);
    return parsed.map((item: { id: string; score: number; summary: string }) => ({
      twitter_id: tweets[parseInt(item.id)]?.twitter_id || item.id,
      score: item.score,
      summary: item.summary,
    }));
  } catch {
    // If parsing fails, return tweets with default scores
    return tweets.map((t) => ({
      twitter_id: t.twitter_id,
      score: 50,
      summary: "Unable to score",
    }));
  }
}
