import { initLogger, wrapOpenAI, wrapAnthropic } from 'braintrust';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';

let braintrustLogger: ReturnType<typeof initLogger> | null = null;
let wrappedOpenAI: OpenAI | null = null;
let wrappedAnthropic: Anthropic | null = null;

export function initBraintrust() {
  if (braintrustLogger) return braintrustLogger;
  
  const projectName = process.env.BRAINTRUST_PROJECT_NAME || 'jessica-emily-ai';
  const apiKey = process.env.BRAINTRUST_API_KEY;
  
  if (!apiKey) {
    console.warn('BRAINTRUST_API_KEY not set, Braintrust logging disabled');
    return null;
  }
  
  try {
    braintrustLogger = initLogger({
      projectName,
      apiKey
    });
    console.log('Braintrust logger initialized successfully');
    return braintrustLogger;
  } catch (error) {
    console.error('Failed to initialize Braintrust:', error);
    return null;
  }
}

export function getWrappedOpenAI(): OpenAI {
  if (wrappedOpenAI) return wrappedOpenAI;
  
  // Initialize logger first
  initBraintrust();
  
  // Create base OpenAI client
  const baseClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
  
  // Wrap with Braintrust if available
  if (braintrustLogger) {
    wrappedOpenAI = wrapOpenAI(baseClient);
    console.log('OpenAI client wrapped with Braintrust');
  } else {
    wrappedOpenAI = baseClient;
    console.log('Using unwrapped OpenAI client (no Braintrust)');
  }
  
  return wrappedOpenAI;
}

export function getWrappedAnthropic(): Anthropic {
  if (wrappedAnthropic) return wrappedAnthropic;

  // Initialize logger first
  initBraintrust();

  const baseClient = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  if (braintrustLogger) {
    wrappedAnthropic = wrapAnthropic(baseClient) as Anthropic;
    console.log('Anthropic client wrapped with Braintrust');
  } else {
    wrappedAnthropic = baseClient;
    console.log('Using unwrapped Anthropic client (no Braintrust)');
  }

  return wrappedAnthropic;
}

export function getBraintrustLogger() {
  if (!braintrustLogger) {
    return initBraintrust();
  }
  return braintrustLogger;
}
