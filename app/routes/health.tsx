export const loader = () => {
  return Response.json(
    {
      status: "ok",
      uptime: process.uptime(),
      timestamp: Date.now(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Content-Type": "application/json",
      },
    }
  );
};
