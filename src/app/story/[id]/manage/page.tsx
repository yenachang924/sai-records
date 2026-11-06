import { ManageStory } from '@/components/ManageStory'

export default async function ManagePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ token?: string }> }) {
  const [{ id }, { token }] = await Promise.all([params, searchParams])
  return <ManageStory id={id} token={token || ''} />
}
