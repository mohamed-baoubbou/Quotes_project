


const MODEL = process.env.HF_MODEL || "Qwen/Qwen2.5-7B-Instruct";
const URL = "https://router.huggingface.co/v1/chat/completions";


async function generateQuoteExplanation(quoteText: string, authorName: string): Promise<string> {
  const prompt = `
                Explain the following quote in a clear and simple way:

                Quote: "${quoteText}"
                Author: ${authorName}

                Rules:
                - Mention historical context if possible (without inventing facts).
                - Explain the meaning of the quote in simple words.
                - Give a real-life interpretation or example.
                - Do NOT include the quote itself in the explanation.
                - Keep it one single paragraph.

                IMPORTANT:
                - You MUST try to find the year when this quote was first published or used.
                - If the exact year is known, return it in the format below.
                - If the year is NOT known or cannot be estimated with confidence:
                → DO NOT output the "date published" line at all
                → Only return the explanation text

                OUTPUT FORMAT (strict):

                If year is known:
                date published: <year>
                <explanation>

                If year is unknown:
                <explanation only>
`;

  if (!process.env.HF_TOKEN) {
    throw new Error("HF_TOKEN is missing in your .env file");
  }

  const response = await fetch(URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.HF_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: "You explain quotes clearly, simply, and factually.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 180,
      temperature: 0.1,
    }),
  });

  const rawText = await response.text();
  let data: any = null;

  try {
    data = JSON.parse(rawText);
  } catch (err) {
    console.warn("Non-JSON AI response:", rawText);
  }

  if (!response.ok) {
    const apiError =
      typeof data?.error === "string"
        ? data.error
        : rawText?.trim()
          ? rawText.trim().slice(0, 300)
          : `AI request failed (${response.status})`;

    throw new Error(apiError);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return (
    data?.choices?.[0]?.message?.content?.trim() ||
    (Array.isArray(data) && data[0]?.generated_text) ||
    data?.generated_text ||
    "No explanation available"
  );
}

export default generateQuoteExplanation