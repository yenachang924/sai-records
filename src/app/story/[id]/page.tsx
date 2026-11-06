import { StoryDetail } from '@/components/StoryDetail'

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <StoryDetail id={id} />
}
