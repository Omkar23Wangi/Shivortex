import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { powerCptDayData, predictions } from "../db/schema";

export async function analyzeUsageAndPredictBill(deviceId: string) {
    try {

        // Fetch last 30 records to avoid complex SQL date matching issues entirely
        const dailyDataRaw = await db.select()
            .from(powerCptDayData)
            .where(eq(powerCptDayData.deviceId, deviceId))
            .orderBy(desc(powerCptDayData.createdAt))
            .limit(30);


        if (dailyDataRaw.length === 0) {
            return "Insufficient data to generate Smart Insights. Please ensure the device is active and aggregating daily data.";
        }

        const prompt = `
        Analyze this DAILY power consumption data for device ${deviceId}:
        ${JSON.stringify(dailyDataRaw)}
        
        Provide a professional report in Markdown:
        1. Consumption Trends (Daily patterns).
        2. Prediction for next month (Units and Bill).
        3. Slab Rates: ₹4.5 (0-100), ₹7.5 (101-300), ₹10.5 (300+).
        4. Reduction Tips.
        5. Safety Advice.
        6. Bill Reduction Strategy.
        
        Current Context: March 2026 in India.
        `;

        const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_KEY;
        if (!apiKey) {
            return "AI Error: API key is missing from environment variables.";
        }


        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://github.com/yourusername/shivortex",
                "X-Title": "ShivoVortex Power Analytics"
            },
            body: JSON.stringify({
                model: "meta-llama/llama-3-8b-instruct:free",
                messages: [
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_tokens: 1000,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`OpenRouter API Error: ${response.status} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const text = data.choices?.[0]?.message?.content;

        if (text) {
            await savePrediction(deviceId, text);
            return text;
        } else {
            return "AI Error: Generated text is empty.";
        }

    } catch (error: any) {

        if (error.message?.includes("API key")) {
            return "AI Error: Invalid or missing API key. Please verify your EXPO_PUBLIC_OPENROUTER_KEY environment variable.";
        }

        if (error.message?.includes("quota") || error.message?.includes("rate limit")) {
            return "AI Quota Error: You've exceeded your API quota. Please wait or upgrade your plan.";
        }

        return `Service Error: ${error.message || "Failed to initiate AI analysis"}`;
    }
}

export async function getLatestSavedPrediction(deviceId: string) {
    try {
        const result = await db.select()
            .from(predictions)
            .where(eq(predictions.device_id, deviceId))
            .orderBy(desc(predictions.createdAt))
            .limit(1);
        return result.length > 0 ? result[0].reduction_tips : null;
    } catch (error) {
        return null;
    }
}

export async function savePrediction(deviceId: string, content: string) {
    try {
        await db.insert(predictions).values({
            device_id: deviceId,
            reduction_tips: content,
            predicted_at: new Date().toISOString(),
            createdAt: new Date().toISOString(),
        });
    } catch (e) { }
}
