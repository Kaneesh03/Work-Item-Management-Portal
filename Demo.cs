static class Demo
{
    public static async Task Seed(PortalDb db)
    {
        db.Categories.AddRange(new Category { Name = "Design" }, new Category { Name = "Engineering" }, new Category { Name = "Marketing" });
        db.Statuses.AddRange(new Status { Name = "To do" }, new Status { Name = "In progress" }, new Status { Name = "Done", IsClosed = true });
        var today = DateOnly.FromDateTime(DateTime.Today);
        db.Tasks.AddRange(
            new WorkItem { CategoryId = 1, StatusId = 2, Priority = 3, DueDate = today.AddDays(0), Title = "Review homepage wireframes" },
            new WorkItem { CategoryId = 2, StatusId = 1, Priority = 2, DueDate = today.AddDays(1), Title = "Set up staging environment" },
            new WorkItem { CategoryId = 3, StatusId = 2, Priority = 3, DueDate = today.AddDays(2), Title = "Draft launch announcement" },
            new WorkItem { CategoryId = 1, StatusId = 1, Priority = 1, DueDate = today.AddDays(3), Title = "Update brand guidelines" },
            new WorkItem { CategoryId = 2, StatusId = 3, Priority = 2, DueDate = today.AddDays(-1), Title = "Test checkout flow" },
            new WorkItem { CategoryId = 3, StatusId = 1, Priority = 2, DueDate = today.AddDays(5), Title = "Plan customer interviews" },
            new WorkItem { CategoryId = 2, StatusId = 3, Priority = 1, DueDate = today.AddDays(-2), Title = "Document API changes" });
        await db.SaveChangesAsync();
    }
}
