import { WriteExperience } from '@/components/WriteExperience'

export default async function WritePage({ searchParams }: { searchParams: Promise<{ questionId?: string }> }) {
  const { questionId } = await searchParams
  return <WriteExperience questionId={questionId} />
}
