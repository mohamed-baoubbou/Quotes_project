

const MODEL = process.env.HF_MODEL || "Qwen/Qwen2.5-7B-Instruct";
const URL = "https://router.huggingface.co/v1/chat/completions";

async function generateAuthorBio(authorName: string): Promise<string> {
  const prompt = `
Write a clear and well-structured long paragraph (about 7–10 short stories/facts) about the famous quote author ${authorName}.

Rules:
- Start the FIRST sentence by clearly stating who this person is (for example: writer, philosopher, scientist, actor, poet, political leader, etc.).
- Mention their date of birth (if known).
- Mention their date of death (if known; otherwise say "still alive" or "unknown").
- Give a short description of their main achievements or why they are famous.
- Include 7–10 interesting facts or short life stories, written as a continuous narrative (NOT bullet points).
- Do NOT include any quotes from them.
- Keep the language factual, simple, and easy to read.
- If the author cannot be found or is fictional, clearly respond with: "author not found".

The response should be one flowing paragraph.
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
          content: "You write concise factual bios. Keep answers short and clear.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 120,
      temperature: 0.4,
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
        : rawText && rawText.trim()
          ? rawText.trim().slice(0, 300)
          : `Hugging Face request failed (${response.status})`;
    throw new Error(apiError);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  if (!data) {
    throw new Error("AI service returned an unexpected non-JSON success response");
  }

  return (
    data?.choices?.[0]?.message?.content?.trim() ||
    (Array.isArray(data) && data[0]?.generated_text) ||
    data?.generated_text ||
    "No information available"
  );
}

export default generateAuthorBio