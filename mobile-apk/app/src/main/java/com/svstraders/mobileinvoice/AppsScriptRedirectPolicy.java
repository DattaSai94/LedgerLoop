package com.svstraders.mobileinvoice;

import java.net.URL;
import java.io.IOException;

/** Restrict API redirects to Apps Script without forwarding tokens to sign-in pages. */
final class AppsScriptRedirectPolicy {
    static String requestMethod(URL target, int status, String previousMethod) throws IOException {
        if (!"https".equalsIgnoreCase(target.getProtocol()) || target.getUserInfo()!=null
                || (target.getPort()!=-1 && target.getPort()!=443))
            throw new IOException("Account service returned an unsafe redirect.");
        String host=target.getHost();
        if ("script.googleusercontent.com".equalsIgnoreCase(host)) return "GET";
        if ("script.google.com".equalsIgnoreCase(host) && target.getPath().startsWith("/macros/"))
            return status==307||status==308 ? previousMethod : "GET";
        if ("accounts.google.com".equalsIgnoreCase(host))
            throw new IOException("Account service redirected to Google sign-in. Reconnect your account and retry.");
        throw new IOException("Account service returned an unexpected redirect to " + host + ".");
    }
}
