import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Server-side Payment Verification Edge Function.
 * Never simulates payment success.
 * If merchant gateway credentials (JAZZCASH_MERCHANT_ID / EASYPAISA_STORE_ID / ONLINE_GATEWAY_SECRET)
 * are not configured in Supabase Edge Function secrets, returns status: 'pending_configuration'.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization header.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !authData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { order_id, payment_method, gateway_payload } = await req.json();
    if (!order_id || !payment_method) {
      return new Response(JSON.stringify({ error: 'order_id and payment_method are required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: order, error: orderErr } = await adminClient
      .from('orders')
      .select('id, customer_id, total_amount_pkr, payment_method, payment_status')
      .eq('id', order_id)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: 'Order not found.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (order.customer_id !== authData.user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (payment_method === 'cash_on_pickup') {
      return new Response(
        JSON.stringify({
          verified: false,
          status: 'pending',
          message: 'Cash on Pickup will be verified by the business upon order collection.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Check server-side merchant secrets
    const gatewaySecrets: Record<string, string | undefined> = {
      jazzcash: Deno.env.get('JAZZCASH_INTEGRITY_SALT'),
      easypaisa: Deno.env.get('EASYPAISA_HASH_KEY'),
      online_payment: Deno.env.get('ONLINE_GATEWAY_SECRET'),
    };

    const secret = gatewaySecrets[payment_method];
    if (!secret) {
      await adminClient
        .from('payments')
        .update({
          status: 'pending_configuration',
          gateway_response: {
            message: `${payment_method} merchant credentials are not configured on the server.`,
            checked_at: new Date().toISOString(),
          },
        })
        .eq('order_id', order_id);

      await adminClient
        .from('orders')
        .update({ payment_status: 'pending_configuration' })
        .eq('id', order_id);

      return new Response(
        JSON.stringify({
          verified: false,
          status: 'pending_configuration',
          message: `${payment_method} gateway credentials are pending server configuration. No charge was simulated.`,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Real HMAC-SHA256 verification when configured
    const signature = gateway_payload?.signature as string | undefined;
    const reference = gateway_payload?.transaction_ref as string | undefined;
    if (!signature || !reference) {
      return new Response(
        JSON.stringify({
          verified: false,
          status: 'failed',
          message: 'Missing gateway transaction reference or cryptographic signature.',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const mac = await crypto.subtle.sign(
      'HMAC',
      key,
      encoder.encode(`${order.id}:${order.total_amount_pkr}:${reference}`),
    );
    const expectedSig = Array.from(new Uint8Array(mac))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    if (expectedSig !== signature.toLowerCase()) {
      await adminClient
        .from('payments')
        .update({
          status: 'failed',
          gateway_response: { error: 'Signature verification failed', reference },
        })
        .eq('order_id', order_id);

      await adminClient.from('orders').update({ payment_status: 'failed' }).eq('id', order_id);

      return new Response(
        JSON.stringify({ verified: false, status: 'failed', message: 'Gateway signature mismatch.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const nowIso = new Date().toISOString();
    await adminClient
      .from('payments')
      .update({
        status: 'verified',
        verified_at: nowIso,
        gateway_response: { reference, verified_at: nowIso },
      })
      .eq('order_id', order_id);

    await adminClient.from('orders').update({ payment_status: 'paid' }).eq('id', order_id);

    return new Response(
      JSON.stringify({ verified: true, status: 'verified', transaction_ref: reference }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
