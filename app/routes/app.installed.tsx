import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher, useNavigate } from "react-router";
import {
  Page,
  Layout,
  Card,
  Text,
  Badge,
  Button,
  EmptyState,
  IndexTable,
  useIndexResourceState,
  Banner,
} from "@shopify/polaris";
import { useTranslation } from "react-i18next";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";
import { uninstallSectionFromTheme } from "../services/themeSectionManager.server";

export const shouldRevalidate = ({ formMethod, actionResult, defaultShouldRevalidate }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return defaultShouldRevalidate;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const cacheKey = `installed_sections_${shop}`;
  const cachedData = getCached<any>(cacheKey);
  if (cachedData) {
    return cachedData;
  }

  const installed = await db.installedSection.findMany({
    where: { shop, isActive: true },
    orderBy: { installedAt: "desc" },
  });

  const result = { installed };
  return setCached(cacheKey, result, 60000);
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  const accessToken = session.accessToken;

  const formData = await request.formData();
  const sectionId = formData.get("sectionId") as string;

  if (!sectionId) {
    return { error: "Section ID is required" };
  }

  const result = await uninstallSectionFromTheme({
    shop,
    admin,
    accessToken,
    sectionId,
  });

  return result;
};

export default function InstalledPage() {
  const { t } = useTranslation();
  const { installed } = useLoaderData<typeof loader>();
  const fetcher = useFetcher();
  const navigate = useNavigate();

  const resourceName = { singular: t("installed_page.resource_singular"), plural: t("installed_page.resource_plural") };
  const { selectedResources, allResourcesSelected, handleSelectionChange } =
    useIndexResourceState(installed);

  if (installed.length === 0) {
    return (
      <Page title={t("installed_page.title")}>
        <Card>
          <EmptyState
            heading={t("installed_page.empty_heading")}
            image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            action={{
              content: t("installed_page.browse_btn"),
              onAction: () => {
                const search = typeof window !== "undefined" ? window.location.search : "";
                navigate(`/app/sections${search}`);
              },
            }}
          >
            <p>
              {t("installed_page.empty_desc")}
            </p>
          </EmptyState>
        </Card>
      </Page>
    );
  }

  const fetcherData = fetcher.data as any;

  return (
    <Page
      title={t("installed_page.title")}
      subtitle={t("installed_page.subtitle", { count: installed.length })}
    >
      <Layout>
        {fetcherData?.success && (
          <Layout.Section>
            <Banner
              title={t("installed_page.remove_success_title", {
                defaultValue: `"${fetcherData.sectionName || "Section"}" uninstalled successfully`,
              })}
              tone="success"
            >
              <p>
                {t("installed_page.remove_success_desc", {
                  defaultValue:
                    "The section has been completely removed from your active theme files. If your Shopify Theme Editor is currently open in another browser tab, please refresh (F5) that tab to update the editor.",
                })}
              </p>
            </Banner>
          </Layout.Section>
        )}
        {fetcherData?.error && (
          <Layout.Section>
            <Banner
              title={t("installed_page.remove_error_title", {
                defaultValue: "Uninstall Error",
              })}
              tone="critical"
            >
              <p>{fetcherData.error}</p>
            </Banner>
          </Layout.Section>
        )}
        <Layout.Section>
          <Card padding="0">
            <IndexTable
              resourceName={resourceName}
              itemCount={installed.length}
              selectedItemsCount={
                allResourcesSelected ? "All" : selectedResources.length
              }
              onSelectionChange={handleSelectionChange}
              headings={[
                { title: t("installed_page.col_section") },
                { title: t("installed_page.col_category") },
                { title: t("installed_page.col_installed") },
                { title: t("installed_page.col_actions") },
              ]}
            >
              {installed.map((section: any, index: number) => (
                <IndexTable.Row
                  id={section.id}
                  key={section.id}
                  selected={selectedResources.includes(section.id)}
                  position={index}
                >
                  <IndexTable.Cell>
                    <Text as="span" fontWeight="semibold">
                      {section.sectionName}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Badge>{section.category}</Badge>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" tone="subdued">
                      {new Date(section.installedAt).toLocaleDateString()}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <fetcher.Form method="POST">
                      <input
                        type="hidden"
                        name="sectionId"
                        value={section.sectionId}
                      />
                      <Button
                        tone="critical"
                        variant="plain"
                        submit
                        loading={
                          fetcher.state !== "idle" &&
                          fetcher.formData?.get("sectionId") ===
                            section.sectionId
                        }
                      >
                        {t("installed_page.remove")}
                      </Button>
                    </fetcher.Form>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

