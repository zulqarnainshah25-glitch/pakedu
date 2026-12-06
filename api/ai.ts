import {
  generateHomeworkWithGemini,
  generateLessonPlanWithGemini,
  generateQuestionPaperWithGemini,
} from '../src/utils/geminiCore.js';
import { validateHomeworkAiRequest } from '../src/utils/homeworkAiHelpers.js';
import { validateQuestionPaperRequest } from '../src/utils/questionPaperLogic.js';
import { handleCvBuild } from '../src/utils/cvBuilderApi.js';
import { getEffectiveGeminiApiKey } from '../src/utils/envConfig.js';
import {
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  authenticateRequest,
  enforceRateLimits,
} from './_security.js';

function getQueryParam(req: any, key: string): string {
  const direct = req?.query?.[key];
  if (typeof direct === 'string') return direct.trim();
  if (Array.isArray(direct) && typeof direct[0] === 'string') return direct[0].trim();
  try {
    const rawUrl = String(req?.url || '');
    if (rawUrl.includes('?')) {
      const sp = new URLSearchParams(rawUrl.split('?')[1]);
      return (sp.get(key) || '').trim();
    }
  } catch {
    // Ignore URL parse error
  }
  return '';
}

export default async function handler(req: any, res: any) {
  if (setCorsAndSecurityHeaders(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  if (!validatePayloadSize(req, res)) return;

  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;

  const rateOk = await enforceRateLimits(req, res, authUser.uid);
  if (!rateOk) return;

  try {
    const rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const typeParam = (
      getQueryParam(req, 'type') ||
      getQueryParam(req, 'action') ||
      (typeof rawBody.type === 'string' ? rawBody.type.trim() : '') ||
      (rawBody.cv ? 'cv' : '')
    ).toLowerCase();

    if (typeParam === 'lesson-plan' || typeParam === 'generate-lesson-plan') {
      const board = String(rawBody.board || 'Sindh Textbook Board (STBB)').slice(0, 80);
      const section = String(rawBody.section || 'Primary').slice(0, 40);
      const className = String(rawBody.className || 'Class 5').slice(0, 30);
      const subject = String(rawBody.subject || 'General Science').slice(0, 60);
      const chapter = String(rawBody.chapter || 'Chapter 1').slice(0, 100);
      const topic = String(rawBody.topic || 'Introduction').slice(0, 120);
      const duration = String(rawBody.duration || '40 Minutes').slice(0, 30);
      const planType = String(rawBody.planType || 'Daily').slice(0, 20);

      const plan = await generateLessonPlanWithGemini(
        {
          board,
          section,
          className,
          subject,
          chapter,
          topic,
          duration,
          planType,
        },
        process.env.GEMINI_API_KEY
      );

      return res.status(200).json({
        source: 'gemini-ai',
        plan,
      });
    }

    if (typeParam === 'question-paper' || typeParam === 'generate-question-paper') {
      const validation = validateQuestionPaperRequest(rawBody);
      if (!validation.valid || !validation.sanitized) {
        return res.status(400).json({
          error: validation.error || 'Invalid question paper parameters.',
        });
      }

      const paper = await generateQuestionPaperWithGemini(
        validation.sanitized,
        process.env.GEMINI_API_KEY
      );

      return res.status(200).json({
        source: 'gemini-ai',
        paper,
      });
    }

    if (typeParam === 'homework' || typeParam === 'generate-homework') {
      const validation = validateHomeworkAiRequest(rawBody);
      if (!validation.valid || !validation.sanitized) {
        return res.status(400).json({
          error: validation.error || 'Invalid homework generation parameters.',
        });
      }

      const homework = await generateHomeworkWithGemini(
        validation.sanitized,
        process.env.GEMINI_API_KEY
      );

      return res.status(200).json({
        source: 'gemini-ai',
        homework,
      });
    }

    if (typeParam === 'cv' || typeParam === 'build-cv') {
      const rawCV = rawBody.cv;
      if (!rawCV) {
        return res.status(400).json({ error: 'Missing CV data in request body.' });
      }

      const apiKey = getEffectiveGeminiApiKey(process.env.GEMINI_API_KEY);
      const result = await handleCvBuild(rawCV, apiKey, 'gemini-3.5-flash-lite');
      return res.status(200).json(result);
    }

    return res.status(400).json({
      error: 'Unknown AI type. Specify ?type=lesson-plan, question-paper, homework, or cv.',
    });
  } catch (error: any) {
    console.error('[api/ai] Error:', error);
    return res.status(500).json({
      error: error?.message || 'AI request processing failed.',
    });
  }
}
