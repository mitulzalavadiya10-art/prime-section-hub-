import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useLoaderData } from "react-router";
import { login } from "../../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const errors = await login(request);
  return { errors };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const errors = await login(request);
  return { errors };
};

export default function Auth() {
  const { errors } = useLoaderData<typeof loader>();
  const errorMessage =
    errors?.shop === "MISSING_SHOP"
      ? "Please enter your Shopify store domain."
      : errors?.shop === "INVALID_SHOP"
      ? "Invalid shop domain. Please enter a valid myshopify.com domain."
      : errors?.shop || "";

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
      <Form method="post" style={{ display: "flex", flexDirection: "column", gap: 12, width: 320 }}>
        <h2 style={{ margin: 0 }}>Log in</h2>
        <input
          name="shop"
          placeholder="your-store.myshopify.com"
          style={{ padding: "10px 14px", borderRadius: 8, border: "1.5px solid #e5e7eb", fontSize: 14 }}
        />
        {errorMessage ? <p style={{ color: "red", fontSize: 13 }}>{errorMessage}</p> : null}
        <button
          type="submit"
          style={{ padding: "10px 14px", borderRadius: 8, background: "#6366f1", color: "#fff", border: "none", fontWeight: 600, cursor: "pointer" }}
        >
          Log in
        </button>
      </Form>
    </div>
  );
}
