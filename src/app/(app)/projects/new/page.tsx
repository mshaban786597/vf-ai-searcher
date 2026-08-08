import { FolderKanban } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ProjectForm } from "../project-form";

export default function NewProjectPage() {
  return (
    <>
      <PageHeader
        title="New Project"
        description="Add a website to track keywords, AI visibility, content, and tasks."
        icon={FolderKanban}
      />
      <Card>
        <CardContent className="p-6">
          <ProjectForm />
        </CardContent>
      </Card>
    </>
  );
}
