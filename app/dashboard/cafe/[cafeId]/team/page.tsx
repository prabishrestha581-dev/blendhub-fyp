import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import TeamMemberForm from "./team-member-form";
import TeamMemberControls from "./team-member-controls";

type Props = {
  params: Promise<{ cafeId: string }>;
};

export default function TeamPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading team...</p>}>
      <TeamContent params={params} />
    </Suspense>
  );
}

async function TeamContent({ params }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;

  const cafeResult = await db.query<{ name: string }>(
    `SELECT cafe.name
     FROM cafe
     JOIN cafe_member AS member ON member.cafe_id = cafe.id
     WHERE cafe.id::text = $1
       AND member.user_id = $2
       AND member.role = 'owner'`,
    [cafeId, session.user.id],
  );

  const cafe = cafeResult.rows[0];
  if (!cafe) notFound();

  const membersResult = await db.query<{
    user_id: string;
    name: string;
    email: string;
    role: string;
  }>(
    `SELECT member.user_id, person.name, person.email, member.role
     FROM cafe_member AS member
     JOIN "user" AS person ON person.id = member.user_id
     WHERE member.cafe_id::text = $1
       AND EXISTS (
         SELECT 1 FROM cafe_member AS owner
         WHERE owner.cafe_id = member.cafe_id
           AND owner.user_id = $2
           AND owner.role = 'owner'
       )
     ORDER BY member.created_at, member.user_id`,
    [cafeId, session.user.id],
  );

    return (
    <div className="w-full text-[#2b1709]">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">
          Team Members
        </h1>

        <p className="mt-1 text-sm text-stone-500">
          Manage team members and permissions for {cafe.name}.
        </p>
      </div>

      {/* Add team member */}
      <TeamMemberForm cafeId={cafeId} />

      {/* Team members table */}
      <section className="mt-6 min-w-0 rounded-xl border border-[#e7dfd4] bg-white">
        <div className="flex items-center justify-between gap-3 p-5">
          <h2 className="text-lg font-semibold">
            Your team
          </h2>

          <span className="text-sm text-stone-500">
            {membersResult.rows.length} members
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="border-y border-[#e7dfd4] bg-[#faf6ee] text-xs text-stone-500">
              <tr>
                <th className="px-5 py-3 font-medium">
                  Member
                </th>

                <th className="px-5 py-3 font-medium">
                  Role
                </th>

                <th className="px-5 py-3 font-medium">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#e7dfd4]">
              {membersResult.rows.map((member) => (
                <tr
                  key={member.user_id}
                  className="transition-colors hover:bg-[#faf6ee]/50"
                >
                  {/* Member information */}
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ede0cf] text-sm font-medium text-[#8d4a11]">
                        {member.name
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((word) => word.charAt(0))
                          .join("")
                          .toUpperCase() || "?"}
                      </div>

                      <div className="min-w-0">
                        <p className="font-medium">
                          {member.name}

                          {member.user_id === session.user.id && (
                            <span className="ml-2 text-xs font-normal text-stone-400">
                              (You)
                            </span>
                          )}
                        </p>

                        <p className="mt-1 wrap-break-word text-xs text-stone-500">
                          {member.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Member role */}
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-md bg-[#faf6ee] px-2.5 py-1 text-xs font-medium capitalize">
                      {member.role}
                    </span>
                  </td>

                  {/* Member controls */}
                  <td className="px-5 py-4">
                    {member.role === "owner" ? (
                      <span className="text-sm text-stone-400">
                        —
                      </span>
                    ) : (
                      <TeamMemberControls
                        key={`${member.user_id}-${member.role}`}
                        cafeId={cafeId}
                        memberUserId={member.user_id}
                        memberName={member.name}
                        currentRole={member.role}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}