import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, beforeEach, afterEach, test, vi } from 'vitest';
import { AssessmentForm } from '../AssessmentForm';

const routerPush = vi.fn();

type FetchMock = (input: RequestInfo | URL, init?: RequestInit | undefined) => Promise<Response>;

declare global {
  interface Window {
    fetch: FetchMock;
  }
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush }),
}));

const instrument = {
  code: 'TEST',
  name: '测试量表',
  version: 'v1',
  questions: [
    { id: 'Q1', label: '题目 1' },
    { id: 'Q2', label: '题目 2' },
  ],
};

const apiBaseUrl = 'http://localhost:4000/api/v1';

describe('AssessmentForm', () => {
  beforeEach(() => {
    routerPush.mockClear();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const fillRequiredProfile = () => {
    fireEvent.change(screen.getByLabelText(/匿名代号/), {
      target: { value: 'demo-user' },
    });
    fireEvent.change(screen.getByLabelText(/年龄/), {
      target: { value: '28' },
    });
  };

  test('未完成题目时阻止提交并提示', async () => {
    window.fetch = vi.fn();

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fillRequiredProfile();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    expect(await screen.findByText('题目 1')).toBeInTheDocument();

    const nextButton = screen.getByRole('button', { name: '下一步' });
    expect(nextButton).toBeDisabled();

    fireEvent.click(nextButton);

    expect(screen.queryByRole('button', { name: '下一步：确认' })).not.toBeInTheDocument();
    expect(window.fetch).not.toHaveBeenCalled();
  });

  test('重复提交返回 409 时引导查看结果', async () => {
    window.localStorage.setItem(
      'assessment-TEST',
      JSON.stringify({
        responses: { Q1: 2, Q2: 3 },
        profile: {
          anonymousCode: 'demo',
          gender: 'male',
          age: 28,
        },
        currentStep: 'review',
      })
    );

    window.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 409, statusText: 'Conflict' }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            completed: true,
            instrumentCodes: ['TEST'],
            result: {
              instrumentCode: 'TEST',
              instrumentVersion: 'v1',
              rawScore: 42,
              standardScore: 55,
              severityLevel: 'normal',
              dimensionScores: { total: 42 },
              dimensionInterpretations: { total: '样例解读' },
              algorithmVersion: 'TEST_V1',
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      );

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fireEvent.click(screen.getByRole('button', { name: '确认提交' }));

    await waitFor(() => {
      expect(routerPush).toHaveBeenCalledWith('/complete?code=TEST');
    });
    expect(window.localStorage.getItem('assessment-TEST')).toBeNull();
    expect(window.localStorage.getItem('assessment-TEST:result')).not.toBeNull();
    expect(window.fetch).toHaveBeenCalledTimes(2);
  });

  test('提交成功后清除缓存并跳转完成页面', async () => {
    window.localStorage.setItem(
      'assessment-TEST',
      JSON.stringify({
        responses: { Q1: 2, Q2: 3 },
        profile: {
          anonymousCode: 'demo',
          gender: 'female',
          age: 30,
        },
        currentStep: 'review',
      })
    );

    window.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          submissionId: 'submission-123',
          submittedAt: new Date().toISOString(),
          message: '已收到，正在后台评分',
          result: {
            instrumentCode: 'TEST',
            instrumentVersion: 'v1',
            rawScore: 30,
            standardScore: 50,
            severityLevel: 'normal',
            dimensionScores: { total: 30 },
            dimensionInterpretations: { total: '示例解读' },
            algorithmVersion: 'TEST_V1',
          },
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fireEvent.click(screen.getByRole('button', { name: '确认提交' }));

    await waitFor(() => {
      expect(routerPush).toHaveBeenCalledWith('/complete?code=TEST');
    });
    expect(window.localStorage.getItem('assessment-TEST')).toBeNull();
    expect(window.localStorage.getItem('assessment-TEST:result')).not.toBeNull();
  });
});
