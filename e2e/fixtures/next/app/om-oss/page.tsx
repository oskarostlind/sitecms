import { block, editable, getContent, text } from "sitecms-next";

export default async function About() {
  const content = await getContent();
  return (
    <main>
      <h1 data-testid="about-title" {...editable("om-oss", "om.title")}>
        {text(content, "om-oss", "om.title")}
      </h1>
      <div data-testid="about-body" {...editable("om-oss", "om.body")} dangerouslySetInnerHTML={{ __html: block(content, "om-oss", "om.body").html }} />
    </main>
  );
}
