export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Call Groq's chat completion endpoint.
 * Returns the assistant's reply as a plain string.
 */
export async function callAI(messages: ChatMessage[]): Promise<string> {
  try {
    const formData = new FormData();
    formData.append("actionType", "chatbot");
    formData.append("messages", JSON.stringify(messages));

    const response = await fetch("/api/ai", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Chatbot proxy returned error: ${response.status} - ${errorText}`);
      return `Error: Unable to get response from AI support (Status ${response.status}).`;
    }

    const data = await response.json();
    if (data.success && data.reply) {
      return data.reply;
    }
    return data.error || "No response received from support.";
  } catch (error) {
    console.error("Failed to fetch chatbot response:", error);
    return "Error: Connection failed. Please check your internet connection.";
  }
}
