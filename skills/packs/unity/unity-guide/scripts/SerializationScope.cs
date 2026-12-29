using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEditor;
using UnityEditor.Compilation;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class SerializationScope
{
    public static void FindFromCommandLine() =>
        FromCommandLine(() => Find(Arg("-serializationScopeTypes")));

    public static void ReserializeFromCommandLine() =>
        FromCommandLine(() => Reserialize(Arg("-serializationScopeTypes"), File.ReadAllText(Arg("-serializationScopePaths"))));

    static void FromCommandLine(Func<string> run)
    {
        try
        {
            File.WriteAllText(Arg("-serializationScopeOut"), run());
            EditorApplication.Exit(0);
        }
        catch (Exception e)
        {
            Debug.LogError("[SerializationScope] " + e);
            EditorApplication.Exit(1);
        }
    }

    public static string Reserialize(string typeNames, string paths)
    {
        var hosts = Hosts(Targets(typeNames));
        var list = paths.Split(new[] { '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(p => p.Trim()).Where(p => p.Length > 0 && !p.StartsWith("#")).ToArray();
        var scenes = list.Where(p => p.EndsWith(".unity", StringComparison.OrdinalIgnoreCase)).ToArray();
        var open = EditorSceneManager.GetSceneManagerSetup();
        if (scenes.Length > 0 && Enumerable.Range(0, EditorSceneManager.sceneCount).Any(i => EditorSceneManager.GetSceneAt(i).isDirty))
            throw new InvalidOperationException("an open scene has unsaved changes: ask the user to save or discard them first");
        AssetDatabase.ForceReserializeAssets(list);

        int recorded = 0;
        foreach (var path in scenes)
        {
            var scene = EditorSceneManager.OpenScene(path, OpenSceneMode.Single);
            foreach (var root in scene.GetRootGameObjects())
                foreach (var component in root.GetComponentsInChildren<MonoBehaviour>(true))
                    if (component != null && hosts.Contains(component.GetType()) && PrefabUtility.IsPartOfPrefabInstance(component))
                    {
                        PrefabUtility.RecordPrefabInstancePropertyModifications(component);
                        recorded++;
                    }
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
        }
        if (scenes.Length > 0)
        {
            if (open.Length > 0 && open.All(s => !string.IsNullOrEmpty(s.path))) EditorSceneManager.RestoreSceneManagerSetup(open);
            else EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        }
        return $"reserialized {list.Length} files; re-recorded {recorded} prefab instance components in {scenes.Length} scenes";
    }

    public static string Find(string typeNames)
    {
        var notes = new List<string>();
        var targets = Targets(typeNames);
        var hosts = Hosts(targets);

        var needles = new HashSet<string>();
        var scripts = MonoImporter.GetAllRuntimeMonoScripts()
            .Concat(AssetDatabase.FindAssets("t:MonoScript").Select(g => AssetDatabase.LoadAssetAtPath<MonoScript>(AssetDatabase.GUIDToAssetPath(g))))
            .Where(s => s != null);
        var found = new HashSet<Type>();
        foreach (var script in scripts)
        {
            var type = script.GetClass();
            if (type == null || !hosts.Contains(type)) continue;
            if (!AssetDatabase.TryGetGUIDAndLocalFileIdentifier(script, out var guid, out long fileId)) continue;
            needles.Add($"fileID: {fileId}, guid: {guid}");
            found.Add(type);
        }
        var projectAssemblies = CompilationPipeline.GetAssemblies()
            .Where(a => a.sourceFiles.Any(f => !Path.GetFullPath(f).Replace('\\', '/').Contains("/Library/PackageCache/")))
            .Select(a => a.name)
            .ToHashSet();
        foreach (var type in hosts.Where(t => !found.Contains(t) && !t.IsAbstract && projectAssemblies.Contains(t.Assembly.GetName().Name)))
            notes.Add($"# no script asset for {type.FullName}: files using it cannot be found by GUID (keep one class per file, named after the file, in a block namespace)");

        var files = Directory.EnumerateFiles("Assets", "*", SearchOption.AllDirectories)
            .Concat(Directory.Exists("Packages") ? Directory.EnumerateFiles("Packages", "*", SearchOption.AllDirectories) : Enumerable.Empty<string>())
            .Where(p => !p.EndsWith(".meta", StringComparison.OrdinalIgnoreCase))
            .Select(p => p.Replace('\\', '/'))
            .Select(p => (path: p, text: ReadUnityYaml(p, notes)))
            .Where(f => f.text != null)
            .ToList();

        var matched = new SortedSet<string>(StringComparer.Ordinal);
        bool grew = true;
        while (grew)
        {
            grew = false;
            foreach (var (path, text) in files)
            {
                if (matched.Contains(path) || !needles.Any(text.Contains)) continue;
                matched.Add(path);
                grew = true;
                if (!path.EndsWith(".prefab", StringComparison.OrdinalIgnoreCase)) continue;
                var prefabGuid = AssetDatabase.AssetPathToGUID(path);
                if (prefabGuid.Length > 0) needles.Add("guid: " + prefabGuid);
                else notes.Add($"# no GUID for {path}: files nesting it were not followed");
            }
        }

        notes.Insert(0, $"# {matched.Count} files serialize {string.Join(", ", targets.Select(t => t.FullName))} ({hosts.Count} host types)");
        return string.Join("\n", notes.Concat(matched));
    }

    static string Arg(string name)
    {
        var args = Environment.GetCommandLineArgs();
        int i = Array.IndexOf(args, name);
        if (i < 0 || i + 1 >= args.Length) throw new ArgumentException("missing " + name);
        return args[i + 1];
    }

    static Type[] Targets(string typeNames) =>
        typeNames.Split(',').Select(n => n.Trim()).Where(n => n.Length > 0).Select(Resolve).ToArray();

    static HashSet<Type> Hosts(Type[] targets)
    {
        var closure = new Closure(targets);
        return TypeCache.GetTypesDerivedFrom<MonoBehaviour>()
            .Concat(TypeCache.GetTypesDerivedFrom<ScriptableObject>())
            .Concat(targets.Where(t => typeof(UnityEngine.Object).IsAssignableFrom(t)))
            .Where(closure.Hosts)
            .ToHashSet();
    }

    // .NET names a nested type Outer+Inner:
    // https://learn.microsoft.com/en-us/dotnet/api/system.type.gettype
    static Type Resolve(string name)
    {
        for (var candidate = name; ; )
        {
            var type = Type.GetType(candidate) ?? AppDomain.CurrentDomain.GetAssemblies()
                .Select(a => a.GetType(candidate)).FirstOrDefault(t => t != null);
            if (type != null) return type;
            var dot = candidate.LastIndexOf('.');
            if (dot < 0) break;
            candidate = candidate.Substring(0, dot) + "+" + candidate.Substring(dot + 1);
        }
        throw new ArgumentException("type not found: " + name + " (use the full name, namespace included)");
    }

    static string ReadUnityYaml(string path, List<string> notes)
    {
        try
        {
            using (var reader = new StreamReader(path))
            {
                var buffer = new char[5];
                if (reader.Read(buffer, 0, 5) != 5 || new string(buffer) != "%YAML") return null;
                return "%YAML" + reader.ReadToEnd();
            }
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            notes.Add($"# scope incomplete: could not read {path} ({e.GetType().Name}); it may serialize the changed type");
            return null;
        }
    }

    // Unity's rules for which fields it serializes:
    // https://docs.unity3d.com/Manual/script-serialization-rules.html
    class Closure
    {
        readonly Type[] targets;
        readonly Dictionary<Type, bool> memo = new Dictionary<Type, bool>();

        public Closure(Type[] targets) => this.targets = targets;

        public bool Hosts(Type host)
        {
            if (targets.Any(t => t.IsAssignableFrom(host))) return true;
            var visited = new HashSet<Type>();
            bool result = Contains(host, visited);
            if (!result)
                foreach (var type in visited)
                    memo[type] = false;
            return result;
        }

        bool Contains(Type type, HashSet<Type> visited)
        {
            if (memo.TryGetValue(type, out var known)) return known;
            if (!visited.Add(type)) return false;
            bool result = SerializedFields(type).Any(f => CarriesTarget(f, visited));
            if (result) memo[type] = true;
            return result;
        }

        bool CarriesTarget(FieldInfo field, HashSet<Type> visited)
        {
            bool byReference = field.IsDefined(typeof(SerializeReference), true);
            foreach (var element in Elements(field.FieldType))
            {
                if (typeof(UnityEngine.Object).IsAssignableFrom(element)) continue;
                if (!byReference)
                {
                    if (Matches(element) || (IsSerializableCustom(element) && Contains(element, visited))) return true;
                    continue;
                }
                // Unity lets a [SerializeReference] field hold any [Serializable] class assignable
                // to it that is no UnityEngine.Object:
                // https://docs.unity3d.com/ScriptReference/SerializeReference.html
                if (targets.Any(t => !typeof(UnityEngine.Object).IsAssignableFrom(t) && element.IsAssignableFrom(t))) return true;
                var candidates = TypeCache.GetTypesDerivedFrom(element).Append(element)
                    .Where(c => !c.IsAbstract && !c.IsInterface && IsSerializableCustom(c));
                if (candidates.Any(c => Matches(c) || Contains(c, visited))) return true;
            }
            return false;
        }

        bool Matches(Type type) => targets.Any(t => t.IsAssignableFrom(type));

        static bool IsSerializableCustom(Type type) =>
            !type.IsPrimitive && !type.IsEnum && type != typeof(string) && type.IsDefined(typeof(SerializableAttribute), false);

        static IEnumerable<Type> Elements(Type type)
        {
            if (type.IsArray) return new[] { type.GetElementType() };
            if (type.IsGenericType)
            {
                var definition = type.GetGenericTypeDefinition();
                if (definition == typeof(List<>) || definition == typeof(Dictionary<,>)) return type.GetGenericArguments();
            }
            return new[] { type };
        }

        static IEnumerable<FieldInfo> SerializedFields(Type type)
        {
            const BindingFlags flags = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
            for (var t = type; t != null && t != typeof(object) && t != typeof(MonoBehaviour) && t != typeof(ScriptableObject); t = t.BaseType)
                foreach (var f in t.GetFields(flags))
                    if (!f.IsStatic && !f.IsLiteral && !f.IsInitOnly && !f.IsNotSerialized &&
                        (f.IsPublic || f.IsDefined(typeof(SerializeField), true) || f.IsDefined(typeof(SerializeReference), true)))
                        yield return f;
        }
    }
}
