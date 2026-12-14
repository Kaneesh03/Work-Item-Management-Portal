using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("Portal");
var demo = builder.Configuration.GetValue<bool>("Demo");
if (!demo && string.IsNullOrWhiteSpace(connection))
    throw new InvalidOperationException("Configure ConnectionStrings__Portal or set Demo=true.");

builder.Services.AddDbContext<PortalDb>(o =>
{
    if (demo) o.UseInMemoryDatabase("Demo");
    else o.UseSqlServer(connection);
});
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = true);
var app = builder.Build();
if (demo)
{
    using var scope = app.Services.CreateScope();
    await Demo.Seed(scope.ServiceProvider.GetRequiredService<PortalDb>());
}

app.Use(async (ctx, next) =>
{
    try { await next(); }
    catch (Exception e) when (!ctx.Response.HasStarted)
    {
        var (code, message) = e.GetBaseException() switch
        {
            SqlException { Number: 547 or 2601 or 2627 } => (409, "Name already used or linked record changed. Refresh and try again."),
            SqlException => (503, "SQL Server unavailable. Check the connection and schema."),
            _ when e is DbUpdateConcurrencyException => (409, "Record changed. Refresh and try again."),
            _ when e is BadHttpRequestException => (400, "Check field types and use YYYY-MM-DD for dates."),
            _ => (500, "Could not complete the request. Please retry.")
        };
        app.Logger.LogError(e, "Request failed");
        await Results.Problem(message, statusCode: code).ExecuteAsync(ctx);
    }
});
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/api/mode", () => new { demo });
Map<Category>("categories");
Map<Status>("statuses");
Map<WorkItem>("tasks");
app.Run();

void Map<T>(string resource) where T : Record
{
    var path = "/api/" + resource;
    var group = app.MapGroup(path);
    group.MapGet("/", async (PortalDb db) =>
    {
        if (typeof(T) == typeof(WorkItem))
            return Results.Ok(await db.Tasks.AsNoTracking()
                .OrderBy(t => t.DueDate == null).ThenBy(t => t.DueDate)
                .ThenByDescending(t => t.Priority).ThenBy(t => t.Id).ToListAsync());
        return Results.Ok(await db.Set<T>().AsNoTracking().OrderBy(x => x.Id).ToListAsync());
    });
    group.MapGet("/{id:int}", async (int id, PortalDb db) =>
        await db.FindAsync<T>(id) is T row ? Results.Ok(row) : Missing());
    Func<T, PortalDb, Task<IResult>> create = (body, db) => Save(body, null, db);
    Func<int, T, PortalDb, Task<IResult>> update = (id, body, db) => Save(body, id, db);
    group.MapPost("/", create);
    group.MapPut("/{id:int}", update);
    group.MapDelete("/{id:int}", async (int id, PortalDb db) =>
    {
        var row = await db.FindAsync<T>(id);
        if (row is null) return Missing();
        if ((row is Category && await db.Tasks.AnyAsync(t => t.CategoryId == id)) ||
            (row is Status && await db.Tasks.AnyAsync(t => t.StatusId == id)))
            return Results.Problem("Reassign linked tasks before deleting this value.", statusCode: 409);
        db.Remove(row);
        await db.SaveChangesAsync();
        return Results.NoContent();
    });

    async Task<IResult> Save(T body, int? id, PortalDb db)
    {
        body.Id = id ?? 0;
        if (body is Label label)
        {
            label.Name = label.Name?.Trim() ?? "";
            if (label.Name.Length is < 1 or > 60) return Invalid("Enter a name of 1–60 characters.");
            var names = await db.Set<T>().Where(x => x.Id != body.Id)
                .Select(x => EF.Property<string>(x, "Name")).ToListAsync();
            if (names.Contains(label.Name, StringComparer.OrdinalIgnoreCase))
                return Results.Problem("That name is already in use.", statusCode: 409);
        }
        if (body is WorkItem task)
        {
            task.Title = task.Title?.Trim() ?? "";
            task.Notes = task.Notes?.Trim() ?? "";
            if (task.Title.Length is < 1 or > 150 || task.Notes.Length > 2000)
                return Invalid("Enter a title of 1–150 characters and up to 2000 characters of notes.");
            if (task.Priority is < 1 or > 3) return Invalid("Priority must be 1, 2 or 3.");
            if (!await db.Categories.AnyAsync(c => c.Id == task.CategoryId) ||
                !await db.Statuses.AnyAsync(s => s.Id == task.StatusId))
                return Invalid("Choose an existing category and status.");
        }
        if (id is null) db.Add(body);
        else
        {
            var row = await db.FindAsync<T>(id.Value);
            if (row is null) return Missing();
            db.Entry(row).CurrentValues.SetValues(body);
        }
        await db.SaveChangesAsync();
        return id is null ? Results.Created($"{path}/{body.Id}", body) : Results.Ok(body);
    }
}

static IResult Invalid(string message) => Results.Problem(message, statusCode: 400);
static IResult Missing() => Results.Problem("Record no longer exists.", statusCode: 404);
