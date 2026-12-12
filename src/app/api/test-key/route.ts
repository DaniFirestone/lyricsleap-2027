
import { NextResponse } from 'next/server';
import { translateText } from '@/ai/flows/translate-text-flow';

export async function GET() {
  console.log("Attempting to test API key by calling a simple translation flow...");

  try {
    const result = await translateText({
      lines: ['hello'],
      sourceLanguage: 'English',
      targetLanguage: 'Spanish',
    });

    if ('error' in result) {
      throw new Error(String(result.error));
    }

    if (result.translatedLines && result.translatedLines[0]?.toLowerCase() === 'hola') {
      console.log("Test successful. Received expected translation.");
      return NextResponse.json(
        { success: true, message: "API key is valid! Translation successful.", result: result.translatedLines },
        { status: 200 }
      );
    } else {
      console.warn("Test completed, but response was not as expected:", result);
      return NextResponse.json(
        { success: false, message: "Test completed, but the AI response was unexpected.", result },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error during API key test:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Check for common authentication error messages
    if (errorMessage.includes('401') || errorMessage.includes('invalid authentication') || errorMessage.includes('API key not valid')) {
      return NextResponse.json(
        { success: false, message: "API key seems to be invalid or missing. Please check your .env file.", error: "401 Unauthorized. " + errorMessage },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { success: false, message: "An error occurred while testing the API key.", error: errorMessage },
      { status: 500 }
    );
  }
}
