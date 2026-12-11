import { Meta, Title } from "@solidjs/meta";
import { WorkspacePageHeader } from "../../../components/app/WorkspacePageHeader";
import { AppPageContainer } from "../../../components/app/AppPageContainer";
import { GuideLibraryWorkspace } from "../../../components/learning/guides/GuideLibraryWorkspace";
import { LearningFeatureGate } from "../../../components/learning/LearningFeatureGate";
import { useAuth } from "../../../lib/auth/context";
import { createLearningGuidesApi } from "../../../lib/api/modules/learning-guides.api";
import {
  LEARNING_LIBRARY_PAGE_TITLE,
  LIBRARY_PAGE_SUBTITLE,
} from "../../../lib/learning/learning-product-copy";
import { learningImportPath, learningNewGuidePath, learningSavedGuidesPath } from "../../../lib/learning/paths";

export default function LearningLibraryPage() {
  const auth = useAuth();
  const api = createLearningGuidesApi(auth.productClient);

  return (
    <LearningFeatureGate>
      <Title>{LEARNING_LIBRARY_PAGE_TITLE}</Title>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <WorkspacePageHeader class="mb-8" eyebrow="Learning workspace" title={LEARNING_LIBRARY_PAGE_TITLE} description={LIBRARY_PAGE_SUBTITLE} actions={<>
          <a class="ui-button inline-flex items-center min-h-11" data-variant="secondary" href={learningSavedGuidesPath()}>
            Saved public guides
          </a>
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
        </>} />
        <GuideLibraryWorkspace api={api} authStatus={() => auth.status()} />
      </AppPageContainer>
    </LearningFeatureGate>
  );
}