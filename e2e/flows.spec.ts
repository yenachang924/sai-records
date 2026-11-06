import { expect, test } from '@playwright/test'

test('question to anonymous submission and private link', async ({ page }) => {
  await page.route('**/api/questions', route => route.fulfill({ json: { questions: [{ id: 'q1', text: '지금 무엇이 막막한가요?', theme: '진로' }] } }))
  await page.route('**/api/stories', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 201, json: { id: '11111111-1111-4111-8111-111111111111', manageToken: 'private-token', status: 'pending' } })
    : route.fulfill({ json: { stories: [] } }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /어쩌면 우리 모두/ })).toBeVisible()
  await page.getByRole('link', { name: /내 이야기 꺼내기/ }).click()
  await expect(page.getByText('지금 무엇이 막막한가요?').first()).toBeVisible()
  await page.getByLabel('나의 이야기').fill('내 방향을 아직 모르겠어요.')
  await page.getByLabel('초대 코드').fill('TEST-INVITE')
  await page.getByRole('button', { name: '고민 보내기' }).click()
  await expect(page.getByText('운영자가 읽은 뒤 공개됩니다.')).toBeVisible()
  await expect(page.getByRole('link', { name: '내 이야기 관리 링크 열기' })).toHaveAttribute('href', /manage\?token=private-token/)
})
