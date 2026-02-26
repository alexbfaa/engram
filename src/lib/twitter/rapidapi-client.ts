// src/lib/twitter/rapidapi-client.ts

const RAPIDAPI_HOST = "twttrapi.p.rapidapi.com";

interface RapidAPITweet {
  id_str: string;
  full_text?: string;
  text?: string;
  created_at: string;
  user: {
    screen_name: string;
    name: string;
  };
  favorite_count?: number;
  retweet_count?: number;
  reply_count?: number;
}

interface RapidAPIResponse {
  data?: {
    user_result?: {
      result?: {
        timeline_response?: {
          timeline?: {
            instructions?: Array<{
              entries?: Array<{
                content?: {
                  content?: {
                    tweetResult?: {
                      result?: {
                        legacy?: RapidAPITweet;
                        core?: {
                          user_result?: {
                            result?: {
                              legacy?: {
                                screen_name: string;
                                name: string;
                              };
                            };
                          };
                        };
                      };
                    };
                  };
                };
              }>;
            }>;
          };
        };
      };
    };
  };
}

export interface ParsedTweet {
  twitter_id: string;
  text: string;
  author_username: string;
  author_display_name: string | null;
  tweet_created_at: string | null;
  engagement_metrics: {
    likes: number;
    retweets: number;
    replies: number;
  };
}

export async function fetchUserTweets(username: string, count: number = 20): Promise<ParsedTweet[]> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY not configured");
  }

  const response = await fetch(
    `https://${RAPIDAPI_HOST}/user-tweets?username=${encodeURIComponent(username)}&count=${count}`,
    {
      headers: {
        "x-rapidapi-host": RAPIDAPI_HOST,
        "x-rapidapi-key": apiKey,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`RapidAPI error: ${response.status} ${response.statusText}`);
  }

  const data: RapidAPIResponse = await response.json();
  const tweets: ParsedTweet[] = [];

  const instructions = data?.data?.user_result?.result?.timeline_response?.timeline?.instructions || [];

  for (const instruction of instructions) {
    const entries = instruction.entries || [];
    for (const entry of entries) {
      const tweetResult = entry.content?.content?.tweetResult?.result;
      if (!tweetResult?.legacy) continue;

      const legacy = tweetResult.legacy;
      const userLegacy = tweetResult.core?.user_result?.result?.legacy;

      tweets.push({
        twitter_id: legacy.id_str,
        text: legacy.full_text || legacy.text || "",
        author_username: userLegacy?.screen_name || username,
        author_display_name: userLegacy?.name || null,
        tweet_created_at: legacy.created_at ? new Date(legacy.created_at).toISOString() : null,
        engagement_metrics: {
          likes: legacy.favorite_count || 0,
          retweets: legacy.retweet_count || 0,
          replies: legacy.reply_count || 0,
        },
      });
    }
  }

  return tweets;
}

export async function searchTweets(query: string, count: number = 20): Promise<ParsedTweet[]> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY not configured");
  }

  const response = await fetch(
    `https://${RAPIDAPI_HOST}/search-top?query=${encodeURIComponent(query)}&count=${count}`,
    {
      headers: {
        "x-rapidapi-host": RAPIDAPI_HOST,
        "x-rapidapi-key": apiKey,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`RapidAPI error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const tweets: ParsedTweet[] = [];

  // Search results have a different structure - parse accordingly
  const instructions = data?.data?.search?.timeline_response?.timeline?.instructions || [];

  for (const instruction of instructions) {
    const entries = instruction.entries || [];
    for (const entry of entries) {
      const tweetResult = entry.content?.content?.tweetResult?.result;
      if (!tweetResult?.legacy) continue;

      const legacy = tweetResult.legacy;
      const userLegacy = tweetResult.core?.user_result?.result?.legacy;

      tweets.push({
        twitter_id: legacy.id_str,
        text: legacy.full_text || legacy.text || "",
        author_username: userLegacy?.screen_name || "unknown",
        author_display_name: userLegacy?.name || null,
        tweet_created_at: legacy.created_at ? new Date(legacy.created_at).toISOString() : null,
        engagement_metrics: {
          likes: legacy.favorite_count || 0,
          retweets: legacy.retweet_count || 0,
          replies: legacy.reply_count || 0,
        },
      });
    }
  }

  return tweets;
}
