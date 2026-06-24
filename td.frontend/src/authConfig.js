const uri = process.env.REACT_APP_WEB_APP_URL
export const msalConfig = {
  auth: {
    clientId: process.env.REACT_APP_AZURE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/ ${process.env.REACT_APP_AZURE_TENANT_ID}`,//  organizations`,// Or use 'common' for multi-tenant // ${process.env.REACT_APP_AZURE_TENANT_ID}
    redirectUri: uri || "http://localhost:3001", // Match this with Azure portal setting
    postLogoutRedirectUri: uri || "http://localhost:3001"
  },
  cache: {
    cacheLocation: "sessionStorage", // or 'sessionStorage'
    storeAuthStateInCookie: false,
  },
};

export const protectedResources = {
  apiList: {
    endpoint: uri || "http://localhost:3001",
    scopes: {
      read: ["https://orcimedlifesciences.sharepoint.com"],
      write: ["https://orcimedlifesciences.sharepoint.com"],
    },
  },
};


export const loginRequest = {
  redirectUri: uri,
  scopes: [
    "User.Read",
    "Mail.Read",
    // "Sites.Read.All",
    // "User.ReadBasic.All",
  ],
};

// const ALLOWED_TENANTS = [
//   "11111111-aaaa-bbbb-cccc-222222222222",
//   "33333333-dddd-eeee-ffff-444444444444",
// ];

// if (!ALLOWED_TENANTS.includes(tenantId)) {
//   throw new Error("Tenant not authorized");
// }

