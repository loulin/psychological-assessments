import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, beforeEach, afterEach, test, vi } from 'vitest';
import { AssessmentForm } from '../AssessmentForm';

const routerPush = vi.fn();

type FetchMock = (
  input: RequestInfo | URL,
  init?: RequestInit | undefined
) => Promise<Response>;

declare global {
  interface Window {
    fetch: FetchMock;
  }
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush })
}));

const instrument = {
  code: 'TEST',
  name: '测试量表',
  version: 'v1',
  questions: [
    { id: 'Q1', label: '题目 1' },
    { id: 'Q2', label: '题目 2' }
  ]
};

const apiBaseUrl = 'http://localhost:5002/api/v1';

describe('AssessmentForm', () => {
  beforeEach(() => {
    routerPush.mockClear();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('未完成题目时阻止提交并提示', async () => {
    window.fetch = vi.fn();

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fireEvent.submit(screen.getByRole('button', { name: '提交量表' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('仍有');
    expect(window.fetch).not.toHaveBeenCalled();
  });

  test('重复提交返回 409 时提示用户', async () => {
    window.localStorage.setItem(
      'assessment-TEST',
      JSON.stringify({
        responses: { Q1: 2, Q2: 3 },
        profile: {
          anonymousCode: 'demo',
          gender: 'male',
          age: 28
        }
      })
    );

    window.fetch = vi.fn().mockResolvedValueOnce(
      new Response(null, { status: 409, statusText: 'Conflict' })
    );

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fireEvent.submit(screen.getByRole('button', { name: '提交量表' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('您已提交过本次测评');
    expect(window.fetch).toHaveBeenCalledTimes(1);
  });

  test('提交成功后清除缓存并跳转完成页面', async () => {
    window.localStorage.setItem(
      'assessment-TEST',
      JSON.stringify({
        responses: { Q1: 2, Q2: 3 },
        profile: {
          anonymousCode: 'demo',
          gender: 'female',
          age: 30
        }
      })
    );

    const submissionId = 'submission-123';
    window.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          submissionId,
          submittedAt: new Date().toISOString(),
          message: '已收到，正在后台评分'
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        }
      )
    );

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fireEvent.submit(screen.getByRole('button', { name: '提交量表' }));

    await waitFor(() => {
      expect(routerPush).toHaveBeenCalledWith('/complete?code=TEST');
    });
    expect(window.localStorage.getItem('assessment-TEST')).toBeNull();
  });
});
