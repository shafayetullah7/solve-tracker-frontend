import { Meta, Title } from '@solidjs/meta';
import { useParams } from '@solidjs/router';
import { Show } from 'solid-js';
import { AppPageContainer } from '../../../../../../components/app/AppPageContainer';
import { LearningFeatureGate } from '../../../../../../components/learning/LearningFeatureGate';
import { AssessmentAuthorWorkspace } from '../../../../../../components/learning/assessment/AssessmentAuthorWorkspace';
import { useAuth } from '../../../../../../lib/auth/context';

export default function AssessmentAuthorPage() {
  const params = useParams<{ guideId: string; assessmentId: string }>();
  const auth = useAuth();
  return (
    <LearningFeatureGate>
      <Title>Author assessment</Title>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <Show when={auth.status() === 'authenticated'}>
          <Show when={`${params.guideId}/${params.assessmentId}`} keyed>
            {(_routeKey) => <AssessmentAuthorWorkspace
              guideId={params.guideId}
              assessmentId={params.assessmentId}
              client={auth.productClient}
            />}
          </Show>
        </Show>
      </AppPageContainer>
    </LearningFeatureGate>
  );
}
