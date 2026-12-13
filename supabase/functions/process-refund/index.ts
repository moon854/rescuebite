import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Admin Refund Processing Edge Function.
 * Verifies caller has active admin role before approving/rejecting refunds.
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
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role, status')
      .eq('id', userData.user.id)
      .single();

    if (!profile || profile.role !== 'admin' || profile.status !== 'active') {
      return new Response(JSON.stringify({ error: 'Forbidden: Active admin role required.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { refund_id, decision, admin_notes } = await req.json();
    if (!refund_id || !['approved', 'rejected', 'completed'].includes(decision)) {
      return new Response(JSON.stringify({ error: 'Valid refund_id and decision required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: refund, error: refErr } = await adminClient
      .from('refunds')
      .update({
        status: decision,
        admin_notes: admin_notes ?? null,
        processed_by: userData.user.id,
      })
      .eq('id', refund_id)
      .select('*')
      .single();

    if (refErr || !refund) {
      return new Response(JSON.stringify({ error: refErr?.message ?? 'Refund not found.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (decision === 'completed') {
      await adminClient.from('payments').update({ status: 'refunded' }).eq('id', refund.payment_id);
      await adminClient
        .from('orders')
        .update({ payment_status: 'refunded', order_status: 'refunded' })
        .eq('id', refund.order_id);
    }

    await adminClient.from('notifications').insert({
      user_id: refund.requested_by,
      title: `Refund ${decision.charAt(0).toUpperCase() + decision.slice(1)}`,
      message: `Your refund request for Rs. ${refund.amount_pkr} has been marked as ${decision}.`,
      type: 'payment',
      reference_type: 'refund',
      reference_id: refund.id,
    });

    return new Response(JSON.stringify({ success: true, refund }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
