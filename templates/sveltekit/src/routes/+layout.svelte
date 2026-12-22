<script lang="ts">
  import { SitecmsAnalytics } from "sitecms-sveltekit/analytics";
  import { SitecmsPreview } from "sitecms-sveltekit/preview";
  import "../app.css";

  let { data, children } = $props();
</script>

{@render children()}

<SitecmsPreview preview={data.sitecmsPreview} />
<SitecmsAnalytics disabled={!!data.sitecmsPreview} />
