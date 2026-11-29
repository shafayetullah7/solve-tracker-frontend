import { Meta, Title } from "@solidjs/meta";
import { AppPageContainer } from "../../../components/app/AppPageContainer";
import { GuideLibraryWorkspace } from "../../../components/learning/guides/GuideLibraryWorkspace";
import { LearningFeatureGate } from "../../../components/learning/LearningFeatureGate";
import { useAuth } from "../../../lib/auth/context";
import { createLearningGuidesApi } from "../../../lib/api/modules/learning-guides.api";
import {
  LEARNING_LIBRARY_PAGE_TITLE,
  LIBRARY_PAGE_SUBTITLE,
} from "../../../lib/learning/learning-product-copy";
import { learningImportPath, learningNewGuidePath } from "../../../lib/learning/paths";

export default function LearningLibraryPage() {
  const auth = useAuth();
  const api = createLearningGuidesApi(auth.productClient);

  return (
    <LearningFeatureGate>
      <Title>{LEARNING_LIBRARY_PAGE_TITLE}</Title>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <header class="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Learning workspace</p>
            <h1 class="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {LEARNING_LIBRARY_PAGE_TITLE}
            </h1>
            <p class="mt-2 max-w-xl text-muted">{LIBRARY_PAGE_SUBTITLE}</p>
          </div>
          <div class="flex flex-wrap gap-2">
          <a
            class="ui-button inline-flex items-center min-h-11"
            data-variant="secondary"
            href={learningImportPath()}
          >
            Import guide
          </a>
          <a
            class="ui-button inline-flex items-center min-h-11"
            data-variant="primary"
            href={learningNewGuidePath()}
          >
            New guide
          </a>
          </div>
        </header>
        <GuideLibraryWorkspace api={api} authStatus={() => auth.status()} />
      </AppPageContainer>
    </LearningFeatureGate>
  );
}