using Microsoft.EntityFrameworkCore;

public abstract class Record
{
    public int Id { get; set; }
}

public abstract class Label : Record
{
    public string Name { get; set; } = "";
}

public sealed class Category : Label { }
public sealed class Status : Label
{
    public bool IsClosed { get; set; }
}

public sealed class WorkItem : Record
{
    public string Title { get; set; } = "";
    public string Notes { get; set; } = "";
    public int CategoryId { get; set; }
    public int StatusId { get; set; }
    public DateOnly? DueDate { get; set; }
    public int Priority { get; set; }
}

public sealed class PortalDb(DbContextOptions<PortalDb> options) : DbContext(options)
{
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Status> Statuses => Set<Status>();
    public DbSet<WorkItem> Tasks => Set<WorkItem>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.HasDefaultSchema("dbo");
        model.Entity<Category>().ToTable("Categories").Property(x => x.Name).HasMaxLength(60);
        model.Entity<Status>().ToTable("Statuses").Property(x => x.Name).HasMaxLength(60);
        var tasks = model.Entity<WorkItem>().ToTable("Tasks");
        tasks.Property(x => x.Title).HasMaxLength(150);
        tasks.Property(x => x.Notes).HasMaxLength(2000);
        tasks.HasOne<Category>().WithMany().HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
        tasks.HasOne<Status>().WithMany().HasForeignKey(x => x.StatusId).OnDelete(DeleteBehavior.Restrict);
    }
}
