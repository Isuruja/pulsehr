import { Plus } from "lucide-react"
import { SetupSampleChart } from "@/components/setup-sample-chart"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { SampleForm } from "@/components/design-system/sample-form"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Status } from "@/components/ui/status"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const rows = [
  {
    name: "Sample employee",
    team: "People operations",
    status: "positive" as const,
    label: "Active",
    note: "Illustrative row for the table pattern",
  },
  {
    name: "Sample contractor",
    team: "Workplace operations",
    status: "neutral" as const,
    label: "Inactive",
    note: "Inactive records stay visible in history",
  },
  {
    name: "Sample review",
    team: "Payroll",
    status: "danger" as const,
    label: "Needs review",
    note: "Danger is reserved for a destructive confirm",
  },
]

function Gallery() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <section id="foundations" className="scroll-mt-20 flex flex-col gap-6">
        <PageHeader
          title="Design system"
          description="Shared shell, type, and components for PulseHR. This page previews the system. Product modules are not built yet."
          action={
            <a href="#forms" className={buttonVariants()}>
              <Plus />
              Sample action
            </a>
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Sample</CardDescription>
              <CardTitle className="text-2xl font-semibold text-navy-900">
                Canvas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Light grey page background with white cards.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Sample</CardDescription>
              <CardTitle className="text-2xl font-semibold text-emerald">
                Emerald
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Accent for primary actions and positive values.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Sample</CardDescription>
              <CardTitle className="text-2xl font-semibold text-navy-900">
                Navy
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Sidebar, top bar, and heading ink.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section id="buttons" className="scroll-mt-20 flex flex-col gap-4">
        <SectionLabel>Buttons</SectionLabel>
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button">Primary</Button>
              <Button type="button" variant="outline">
                Outline
              </Button>
              <Button type="button" variant="secondary">
                Secondary
              </Button>
              <Button type="button" variant="ghost">
                Ghost
              </Button>
              <Button type="button" variant="destructive">
                Destructive
              </Button>
              <Button type="button" variant="link">
                Link
              </Button>
              <Button type="button" disabled>
                Disabled
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Primary is emerald. Destructive is for a confirm step, not a default action.
            </p>
          </CardContent>
        </Card>
      </section>

      <section id="cards" className="scroll-mt-20 flex flex-col gap-4">
        <SectionLabel>Cards</SectionLabel>
        <Card>
          <CardHeader>
            <CardTitle>Record summary</CardTitle>
            <CardDescription>
              White surface, line border, and a light shadow.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground">
              Lists, forms, and charts sit inside cards. The page itself stays on the canvas.
            </p>
          </CardContent>
        </Card>
      </section>

      <section id="badges" className="scroll-mt-20 flex flex-col gap-4">
        <SectionLabel>Badges</SectionLabel>
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Active</Badge>
              <Badge variant="secondary">HR Manager</Badge>
              <Badge variant="outline">Employee</Badge>
              <Badge variant="destructive">Confirm</Badge>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
              <Status tone="positive">Active</Status>
              <Status tone="neutral">Inactive</Status>
              <Status tone="danger">Needs review</Status>
            </div>
          </CardContent>
        </Card>
      </section>

      <section id="tables" className="scroll-mt-20 flex flex-col gap-4">
        <SectionLabel>Tables</SectionLabel>
        <Card>
          <CardHeader>
            <CardTitle>Sample directory</CardTitle>
            <CardDescription>
              Static rows for the table pattern. Scroll sideways on a narrow screen.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{row.team}</TableCell>
                    <TableCell>
                      <Status tone={row.status}>{row.label}</Status>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.note}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      <section id="forms" className="scroll-mt-20 flex flex-col gap-4">
        <SectionLabel>Forms</SectionLabel>
        <Card>
          <CardHeader>
            <CardTitle>Sample record</CardTitle>
            <CardDescription>
              One column on small screens, two columns from the tablet breakpoint. This form does not save.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SampleForm />
          </CardContent>
        </Card>
      </section>

      <section id="charts" className="scroll-mt-20 flex flex-col gap-4">
        <SectionLabel>Charts</SectionLabel>
        <Card>
          <CardHeader>
            <CardTitle>Sample series</CardTitle>
            <CardDescription>
              Emerald for the main series. Navy at 40% opacity for comparison.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="-mt-8">
              <SetupSampleChart />
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}

export { Gallery }
