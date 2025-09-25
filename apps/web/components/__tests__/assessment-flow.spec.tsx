import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  const proceedToReviewWithoutAnswers = () => {
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.click(screen.getByRole('button', { name: '下一步：确认' }));
  };

  test('未完成题目时阻止提交并提示', async () => {
    window.fetch = vi.fn();

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fillRequiredProfile();
    proceedToReviewWithoutAnswers();

    const submitButton = screen.getByRole('button', { name: '确认提交' });
    expect(submitButton).toBeDisabled();
    expect(screen.getByText(/还有 2 题未完成/)).toBeInTheDocument();

    fireEvent.click(submitButton);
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
          age: 28,
        },
        currentStep: 'review',
      })
    );

    window.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 409, statusText: 'Conflict' }));

    render(<AssessmentForm instrument={instrument} apiBaseUrl={apiBaseUrl} />);

    fireEvent.click(screen.getByRole('button', { name: '确认提交' }));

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
  });
});
