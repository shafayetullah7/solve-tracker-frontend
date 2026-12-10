import { Meta, Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { createSignal } from "solid-js";
import { LearningPageHeader } from "../../../components/learning/LearningPageHeader";
import { AppPageContainer } from "../../../components/app/AppPageContainer";
import { GuideCreateForm } from "../../../components/learning/guides/GuideCreateForm";
import { LearningFeatureGate } from "../../../components/learning/LearningFeatureGate";
import { useAuth } from "../../../lib/auth/context";
import { createLearningGuidesApi } from "../../../lib/api/modules/learning-guides.api";
import { learningGuidePath, learningImportPath, learningLibraryPath } from "../../../lib/learning/paths";

export default function LearningNewGuidePage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const api = createLearningGuidesApi(auth.productClient);
  const [pending, setPending] = createSignal(false);
  const [error, setError] = createSignal<string | undefined>();

  async function onSubmit(input: { title: string; description: string }) {
    if (pending()) return;
    setPending(true);
    setError(undefined);
    try {
      const receipt = await api.create({
        title: input.title,
        description: input.description,
        operationId: crypto.randomUUID(),
      });
      navigate(learningGuidePath(receipt.resourceId));
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Could not create guide.");
    } finally {
      setPending(false);
    }
  }

  return (
    <LearningFeatureGate>
      <Title>New guide</Title>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <LearningPageHeader class="mb-8" eyebrow="Learning workspace" title="Create a study guide"
          description="Give your learning path a name. Add curriculum steps and content after creation."
          backHref={learningLibraryPath()} backLabel="All guides" />
        <div class="workspace-form ms-0 space-y-6">
          <section class="import-surface">
          <h2 class="mb-5 text-lg font-semibold">Guide details</h2>
          <GuideCreateForm pending={pending()} error={error()} onSubmit={onSubmit} />
          </section>
          <p class="text-sm text-muted">Already have a curriculum? <a class="font-medium text-brand hover:underline" href={learningImportPath()}>Import an existing guide</a>.</p>
        </div>
      </AppPageContainer>
    </LearningFeatureGate>
  );
}