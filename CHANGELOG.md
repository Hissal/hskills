# Changelog

## [0.5.1](https://github.com/Hissal/hskills/compare/v0.5.0...v0.5.1) (2027-01-02)


### Features

* **evals:** run skills that start helpers, isolated and counted in full ([#552](https://github.com/Hissal/hskills/issues/552)) ([a1d5986](https://github.com/Hissal/hskills/commit/a1d5986423dcda89ea782b1083cf1080310c8f73))
* **pr:** score a pull request 4 of 4 when it adds or widens a dependency on the internals of an engine, framework or package ([#543](https://github.com/Hissal/hskills/issues/543)) ([807b3ab](https://github.com/Hissal/hskills/commit/807b3abfdd060cab0bcb5bdc7ed488846dddadd6))
* **unity-guide:** keep one list of the places that rely on private parts of Unity or a package, and check it on every update ([#543](https://github.com/Hissal/hskills/issues/543)) ([807b3ab](https://github.com/Hissal/hskills/commit/807b3abfdd060cab0bcb5bdc7ed488846dddadd6))


### Bug Fixes

* **delegating:** keep a review off the model that wrote the work ([#549](https://github.com/Hissal/hskills/issues/549)) ([7791f4c](https://github.com/Hissal/hskills/commit/7791f4c55462c222e4f15d7f3b2528148e8f4e13))
* **delegating:** let a held agent on T3 end its turn to wait ([#557](https://github.com/Hissal/hskills/issues/557)) ([c5fab79](https://github.com/Hissal/hskills/commit/c5fab79f94ab944ddea2d88c5fcaba80c044e1af))
* **evals:** keep a clean run clean and a final report whole ([#553](https://github.com/Hissal/hskills/issues/553)) ([f734127](https://github.com/Hissal/hskills/commit/f734127f2c2950166e0cf1ea18e6fb141be7645a))
* **full-send:** leave a pull request scored 4 of 4 for the owner to merge ([#544](https://github.com/Hissal/hskills/issues/544)) ([1e999ac](https://github.com/Hissal/hskills/commit/1e999ace5405bfaa525104d8f8a2acb778b6f5a7))
* **install:** give the guard probe a minute and say how it failed ([#556](https://github.com/Hissal/hskills/issues/556)) ([621a308](https://github.com/Hissal/hskills/commit/621a308aa5f7903faaeed9858f2fcad07d46f831))
* **unity-verification:** launch editors detached from the shell call ([#555](https://github.com/Hissal/hskills/issues/555)) ([d71d524](https://github.com/Hissal/hskills/commit/d71d524d42caf91c86db828aa441eef7b5de698b))

## [0.5.0](https://github.com/Hissal/hskills/compare/v0.4.0...v0.5.0) (2027-01-01)


### ⚠ BREAKING CHANGES

* **install:** remove the --owner-steering option and leave personal steering files alone ([#526](https://github.com/Hissal/hskills/issues/526))

### Features

* **install:** remove the --owner-steering option and leave personal steering files alone ([#526](https://github.com/Hissal/hskills/issues/526)) ([10e524b](https://github.com/Hissal/hskills/commit/10e524b2e36ad5534b784df232b33727a9c84bd2))


### Bug Fixes

* **babysit-pr:** finish the independent work before asking about a held decision ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **delegating:** let agents settle open choices and report them, and return before work reaches another project ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **diagnosing-bugs:** stop offering an incident review ([#542](https://github.com/Hissal/hskills/issues/542)) ([9531608](https://github.com/Hissal/hskills/commit/9531608b8b2fea18b05d7ae5cfc2706a22bc909c))
* **full-send:** hand over a ready pull request when only a check by a person is left ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **full-stop:** ask at once about a decision of yours it thinks is wrong, when you have been answering ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **handoff:** let the next session change an agent's own choices ([#527](https://github.com/Hissal/hskills/issues/527)) ([e79c33d](https://github.com/Hissal/hskills/commit/e79c33d41836f555d99e4aa7e68dc35c6c721d36))
* **implement-spec:** leave out tickets that are not ready for an agent, and deliver the rest when one decision is held ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **implement:** build the fix the cause needs, and wait only for what cannot be undone ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **install:** keep the ownership record readable when writing it is interrupted ([#526](https://github.com/Hissal/hskills/issues/526)) ([10e524b](https://github.com/Hissal/hskills/commit/10e524b2e36ad5534b784df232b33727a9c84bd2))
* **issue:** mark an issue ready when nothing is left that only you can decide ([#527](https://github.com/Hissal/hskills/issues/527)) ([e79c33d](https://github.com/Hissal/hskills/commit/e79c33d41836f555d99e4aa7e68dc35c6c721d36))
* **receiving-review:** hold a fix that cannot be undone or goes against your decision, in every review round ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **setup-project:** offer the vendor skills you settled on from its own list instead of a page that can move ([#534](https://github.com/Hissal/hskills/issues/534)) ([5e62a78](https://github.com/Hissal/hskills/commit/5e62a78b9900cb18a1c475594efbb2c0d87df8b7))
* **skills:** remove contradictions and dead references ([#528](https://github.com/Hissal/hskills/issues/528)) ([d136a79](https://github.com/Hissal/hskills/commit/d136a795edf0449fcd3648d186ff4413c13b6d73))
* **to-spec:** use a shorter template that keeps findings, your decisions and assumptions apart ([#527](https://github.com/Hissal/hskills/issues/527)) ([e79c33d](https://github.com/Hissal/hskills/commit/e79c33d41836f555d99e4aa7e68dc35c6c721d36))
* **to-tickets:** show the acceptance criteria before publishing, with the inferred ones marked ([#527](https://github.com/Hissal/hskills/issues/527)) ([e79c33d](https://github.com/Hissal/hskills/commit/e79c33d41836f555d99e4aa7e68dc35c6c721d36))
* **triage:** ask you before a reporter's request becomes binding ([#527](https://github.com/Hissal/hskills/issues/527)) ([e79c33d](https://github.com/Hissal/hskills/commit/e79c33d41836f555d99e4aa7e68dc35c6c721d36))
* **verifying:** ask for a test only where one is worth having, and keep waiting for your answer on a floor guard finding ([#525](https://github.com/Hissal/hskills/issues/525)) ([915dea5](https://github.com/Hissal/hskills/commit/915dea574dccd183091f2b6e1ae49df88b5a8883))
* **writing-for-agents:** say to quote a description that contains a colon and a space ([#541](https://github.com/Hissal/hskills/issues/541)) ([aa9aba9](https://github.com/Hissal/hskills/commit/aa9aba9c90f942c2f36570aacc302665b2e15c09))

## [0.4.0](https://github.com/Hissal/hskills/compare/v0.3.1...v0.4.0) (2027-01-01)


### ⚠ BREAKING CHANGES

* **testing:** rename the tdd skill to testing ([#510](https://github.com/Hissal/hskills/issues/510))

### Features

* **eval:** add the skill-eval skill ([#516](https://github.com/Hissal/hskills/issues/516)) ([5559535](https://github.com/Hissal/hskills/commit/55595353128fbc51b7a6d405200d8c41318a23da))
* **eval:** grade, blind and save runs that end in a pull request ([#519](https://github.com/Hissal/hskills/issues/519)) ([7e19fc0](https://github.com/Hissal/hskills/commit/7e19fc0fd49b298a544ba695161647fd65b29240))
* **eval:** let an isolated run set its effort and seed its home ([#506](https://github.com/Hissal/hskills/issues/506)) ([e3e988e](https://github.com/Hissal/hskills/commit/e3e988ef7b220bb5846fb7238b5c5a32371fe60f))
* **eval:** run evals on Opus and Astra only ([#507](https://github.com/Hissal/hskills/issues/507)) ([c31f16b](https://github.com/Hissal/hskills/commit/c31f16b821fb18d0db022b7a1b140e34177d9d38))
* **eval:** split the eval procedure from its cases and add tools for a case library ([#514](https://github.com/Hissal/hskills/issues/514)) ([134f3cc](https://github.com/Hissal/hskills/commit/134f3cc09cff011e05f96c92e30cbf91d39cc512))
* **tdd:** turn the skill into a guide to which tests are worth having ([#508](https://github.com/Hissal/hskills/issues/508)) ([cd38cb1](https://github.com/Hissal/hskills/commit/cd38cb1d103fd5a530370056aec094517fbf9992))
* **test-review:** clean up bad tests when asked, and judge by the testing rules ([#517](https://github.com/Hissal/hskills/issues/517)) ([0faddf0](https://github.com/Hissal/hskills/commit/0faddf0f164c9b8e7373b0a49363256e379198bd))
* **test-review:** put missed bugs first and recheck before reporting ([#521](https://github.com/Hissal/hskills/issues/521)) ([3d630ee](https://github.com/Hissal/hskills/commit/3d630ee676ea644705be146ea494acbaee4022d4))
* **test-review:** watch for checks lost in a repair ([#518](https://github.com/Hissal/hskills/issues/518)) ([348c2b4](https://github.com/Hissal/hskills/commit/348c2b48416f5f827d9c9b605877ed5225b6bc26))
* **testing:** rename the tdd skill to testing ([#510](https://github.com/Hissal/hskills/issues/510)) ([0f8be20](https://github.com/Hissal/hskills/commit/0f8be20b5c254ad9018d6bf998057bf4bd6a0800))


### Bug Fixes

* **delegating:** run shares of an agent's own job on its own model ([#520](https://github.com/Hissal/hskills/issues/520)) ([9f609ec](https://github.com/Hissal/hskills/commit/9f609ec215b0c680754fe51f7bb5fa332c6290ef))
* **eval:** count a whole skill body in Codex output as the load ([#515](https://github.com/Hissal/hskills/issues/515)) ([051a31b](https://github.com/Hissal/hskills/commit/051a31bb71421efcdb26e67d585b3871ff9401a8))
* **eval:** follow only the cd that lasts inside one command ([#512](https://github.com/Hissal/hskills/issues/512)) ([abeacc8](https://github.com/Hissal/hskills/commit/abeacc88b343db19eba0b4c0336de3f8f64caead))
* **eval:** read each command from the folder its shell was in ([#509](https://github.com/Hissal/hskills/issues/509)) ([32d4533](https://github.com/Hissal/hskills/commit/32d453373c71f1d6f7ef0a11c9514db83f3f69d9))
* **eval:** treat a hidden skill read as inconclusive ([#511](https://github.com/Hissal/hskills/issues/511)) ([a164e29](https://github.com/Hissal/hskills/commit/a164e29279e115801b1cc435b4f7f25bbfab0187))
* **pr:** let an agent merge a stack the owner told it to merge ([#504](https://github.com/Hissal/hskills/issues/504)) ([a85b940](https://github.com/Hissal/hskills/commit/a85b94010808a28d370b0bb82118ba72b77d6991))

## [0.3.1](https://github.com/Hissal/hskills/compare/v0.3.0...v0.3.1) (2026-12-29)


### Features

* **constraints:** report ADR changes and over-long new ADRs ([#496](https://github.com/Hissal/hskills/issues/496)) ([b98e9f9](https://github.com/Hissal/hskills/commit/b98e9f966d9bac13acffc8d2e2868de448d50924))
* **domain-modeling:** keep the glossary to terms that were confused ([#501](https://github.com/Hissal/hskills/issues/501)) ([760bd2e](https://github.com/Hissal/hskills/commit/760bd2e6c415b7a3a5b05ea15e23a4c2a486ef99))
* **domain-modeling:** mark superseded ADRs and cut our own to the format ([#499](https://github.com/Hissal/hskills/issues/499)) ([fea7589](https://github.com/Hissal/hskills/commit/fea7589aa2a5f367903f7b3f4044acb052ac3e7d))
* **setup-project:** let comments cite a package's internals ([#497](https://github.com/Hissal/hskills/issues/497)) ([d2c61a6](https://github.com/Hissal/hskills/commit/d2c61a6e769b9e6be7804378482ffb93204ea2c3))


### Bug Fixes

* **command-guard:** allow one literal rewrite of an unresolved target ([#500](https://github.com/Hissal/hskills/issues/500)) ([0e42913](https://github.com/Hissal/hskills/commit/0e429135b1e1ee735724b2d6a9b3f5529837634d))

## [0.3.0](https://github.com/Hissal/hskills/compare/v0.2.0...v0.3.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* **constraints:** split floor guard rules into violations and findings ([#482](https://github.com/Hissal/hskills/issues/482))

### Features

* **command-guard:** pause pattern and user-wide process kills ([#465](https://github.com/Hissal/hskills/issues/465)) ([411f8bd](https://github.com/Hissal/hskills/commit/411f8bd077aa955535e1fd476566693c4ee43b26))
* **constraints:** split floor guard rules into violations and findings ([#482](https://github.com/Hissal/hskills/issues/482)) ([ebea198](https://github.com/Hissal/hskills/commit/ebea198f8966e59bd80d75ff48b5666fd0f0091e))
* **eval:** isolate behavioural eval runs with a runner and document why ([#471](https://github.com/Hissal/hskills/issues/471)) ([d9765e0](https://github.com/Hissal/hskills/commit/d9765e040bf2c24b1591e27f7e957a90151acba1))
* **implement:** settle open behaviour, stop at a wrong decision ([#489](https://github.com/Hissal/hskills/issues/489)) ([76a6427](https://github.com/Hissal/hskills/commit/76a64271aba5d5ca00b6fa61e2ce9182a400d6ab))
* **pr:** hold the risk floor on the floor guard and state its findings ([#483](https://github.com/Hissal/hskills/issues/483)) ([116b673](https://github.com/Hissal/hskills/commit/116b673af0ff61e14d37bdaec3ed84f72f18d2a3))
* **pr:** let projects and packs extend risk scoring ([#464](https://github.com/Hissal/hskills/issues/464)) ([10fd755](https://github.com/Hissal/hskills/commit/10fd755c30a181f2383f5bdd9a05b49046cd0709))
* **pr:** score every PR head's risk with a path floor and an independent scorer ([#463](https://github.com/Hissal/hskills/issues/463)) ([d42f194](https://github.com/Hissal/hskills/commit/d42f194d317c34aca0e3e2b7f1c2d2a2ed53901b))
* **setup-project:** offer a rule that bans code comments ([#492](https://github.com/Hissal/hskills/issues/492)) ([081df45](https://github.com/Hissal/hskills/commit/081df4542d3ab60527023cb0370d3833c4b0b5ee))
* **setup-project:** offer updates to files an earlier run wrote ([#491](https://github.com/Hissal/hskills/issues/491)) ([713cbfc](https://github.com/Hissal/hskills/commit/713cbfc52b582fe4c335d77fef7344168fcd1ef8))
* **unity-pack:** offer risk rules and answer the risk scorer ([#466](https://github.com/Hissal/hskills/issues/466)) ([2dc498e](https://github.com/Hissal/hskills/commit/2dc498e12b4320d6305b4af888cae88993729375))


### Bug Fixes

* **command-guard:** resolve device-prefixed paths like the plain path ([#478](https://github.com/Hissal/hskills/issues/478)) ([3ef948e](https://github.com/Hissal/hskills/commit/3ef948e5655f5d00a9ec979670abc6953afac7f8))
* **domain-modeling:** keep ADRs rare, small and unedited ([#475](https://github.com/Hissal/hskills/issues/475)) ([45a05b0](https://github.com/Hissal/hskills/commit/45a05b0fe91e35cf327aa8c3828b061e244ef216))
* **handoff:** start handed-off work without asking to confirm ([#461](https://github.com/Hissal/hskills/issues/461)) ([6c11aa6](https://github.com/Hissal/hskills/commit/6c11aa656823893d85af14cd6c47efb45de59bf6))
* **implement:** make the change a correct build needs, whatever its size ([#474](https://github.com/Hissal/hskills/issues/474)) ([63b9682](https://github.com/Hissal/hskills/commit/63b9682cef4ea1af17dcdf3fc3a4287c67760ca5))
* **pr:** read the PR's state and the commits before every push ([#490](https://github.com/Hissal/hskills/issues/490)) ([38691bc](https://github.com/Hissal/hskills/commit/38691bc526478aeac9861f79ad52010f5c505b38))
* **pr:** score risk by the harm of a wrong merge, not its reach ([#467](https://github.com/Hissal/hskills/issues/467)) ([9002f09](https://github.com/Hissal/hskills/commit/9002f09f536c6000efe61c90a36e76ea98457447))
* **triage:** hand over the problem and the owner's decisions, not a fix ([#486](https://github.com/Hissal/hskills/issues/486)) ([c690dc7](https://github.com/Hissal/hskills/commit/c690dc716e8b9186d2bdd57a6478572c4e9a11d9))

## [0.2.0](https://github.com/Hissal/hskills/compare/v0.1.1...v0.2.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **core:** move full-stop, full-send and babysit-pr into core ([#424](https://github.com/Hissal/hskills/issues/424))

### Features

* **core:** move full-stop, full-send and babysit-pr into core ([#424](https://github.com/Hissal/hskills/issues/424)) ([599190a](https://github.com/Hissal/hskills/commit/599190a3b92704a4386ea6e261f6376feb65fc1f))
* **csharp-pack:** add the C# pack's references, style choice and Unity flag ([#455](https://github.com/Hissal/hskills/issues/455)) ([319da27](https://github.com/Hissal/hskills/commit/319da27f9a1d8ece50eacea2c764b2e9bb791b99))
* **experimental-pack:** add the prune-landed trial ([#434](https://github.com/Hissal/hskills/issues/434)) ([2ffe075](https://github.com/Hissal/hskills/commit/2ffe0757f32c71be61ef61015014723f07f39e22))
* **triage:** link the agent brief from the top of the issue body ([#457](https://github.com/Hissal/hskills/issues/457)) ([552195f](https://github.com/Hissal/hskills/commit/552195f80ba65f266f2e473762251b2e45b1df55))
* **unity-pack:** make unity-networking general with stack references ([#442](https://github.com/Hissal/hskills/issues/442)) ([c1762ea](https://github.com/Hissal/hskills/commit/c1762ea3c66ecb49cdb121d94f7d8de6e41f6366))


### Bug Fixes

* explain pack guides where agents meet them ([#450](https://github.com/Hissal/hskills/issues/450)) ([18c6a6b](https://github.com/Hissal/hskills/commit/18c6a6be1dd6a6484382881e977fc2b96680e00e))
* **full-send:** review before the PR and report skipped process calls ([d4360ac](https://github.com/Hissal/hskills/commit/d4360ac058a97df7ffeca30cb50a08051c145913))
* **full-stop:** review before the PR and report skipped process calls ([d4360ac](https://github.com/Hissal/hskills/commit/d4360ac058a97df7ffeca30cb50a08051c145913))
* **handoff:** make loading the listed skills the reader's one instruction ([#425](https://github.com/Hissal/hskills/issues/425)) ([080dbb6](https://github.com/Hissal/hskills/commit/080dbb601cb199f9f1cb9065038ff26e746ca48b))
* **implement-spec:** judge diff-check findings before a fix round ([#447](https://github.com/Hissal/hskills/issues/447)) ([834e04e](https://github.com/Hissal/hskills/commit/834e04ec7503fdc012800d7155629787b1914840))
* **implement-spec:** move a group when the split fails on order ([#454](https://github.com/Hissal/hskills/issues/454)) ([eeb01b3](https://github.com/Hissal/hskills/commit/eeb01b30370acbdf65910c0fda7e667b7491b033))
* **implement-spec:** read the implementer's run record in a diff check ([#453](https://github.com/Hissal/hskills/issues/453)) ([48766b3](https://github.com/Hissal/hskills/commit/48766b39678e88b294d3d0a390b54ef58484e93e))
* **implement-spec:** remove each worktree once no agent needs it ([#451](https://github.com/Hissal/hskills/issues/451)) ([6ff2409](https://github.com/Hissal/hskills/commit/6ff2409daeef0f5ffc883da4773e592b59e59a1d))
* **implement:** review small diffs and report skipped process calls ([d4360ac](https://github.com/Hissal/hskills/commit/d4360ac058a97df7ffeca30cb50a08051c145913))
* **pr:** give each closing issue its own keyword and read links back ([#429](https://github.com/Hissal/hskills/issues/429)) ([d7682ea](https://github.com/Hissal/hskills/commit/d7682ea7f0e2f51f74c9bc759743df6ca918db04))
* **setup-project:** keep template text out of written project docs ([#448](https://github.com/Hissal/hskills/issues/448)) ([9cff889](https://github.com/Hissal/hskills/commit/9cff88957bc3ee27cf274e688ddbb0af3625c009))
* **unity-pack:** fact-check the skills against the current releases ([#440](https://github.com/Hissal/hskills/issues/440)) ([8ca5e2a](https://github.com/Hissal/hskills/commit/8ca5e2ad748aaa3f2429a5ebfc2a64391300dccd))
* **unity-pack:** leave Bee and pid files out of a warm copy ([#445](https://github.com/Hissal/hskills/issues/445)) ([913f7da](https://github.com/Hissal/hskills/commit/913f7da1d287835b4e29b9056de09ee07cb3ad34))
* **unity-pack:** name a lapsed sign-in behind a package 401 ([#452](https://github.com/Hissal/hskills/issues/452)) ([b660bfb](https://github.com/Hissal/hskills/commit/b660bfb3590bf88a237d3c3080eb8c9b4b24220f))
* **vendoring:** read issue lists over 1 MiB in the drift report ([#443](https://github.com/Hissal/hskills/issues/443)) ([89e34c5](https://github.com/Hissal/hskills/commit/89e34c54b1cbcc62cc8079f1d0b28cd7f1451e63))
* **writing-for-agents:** require a Versions line on new pack references ([#456](https://github.com/Hissal/hskills/issues/456)) ([f7f2873](https://github.com/Hissal/hskills/commit/f7f2873765ba929986fbef29108b1e50232092b2))

## [0.1.1](https://github.com/Hissal/hskills/compare/v0.1.0...v0.1.1) (2026-11-14)


### Features

* **architecture-review:** check the declared module graph every run ([#363](https://github.com/Hissal/hskills/issues/363)) ([87fea34](https://github.com/Hissal/hskills/commit/87fea3402d1c3f4f22561447377262344ddbbfce))
* **babysit-pr:** bound review rounds with a per-reviewer budget and a round record ([d7957a9](https://github.com/Hissal/hskills/commit/d7957a913cf827ad8f2c1cc5f6aa2e0ee34467de))
* **babysit-pr:** tend a PR stack as one unit ([#379](https://github.com/Hissal/hskills/issues/379)) ([7e5bfe7](https://github.com/Hissal/hskills/commit/7e5bfe7cc8f1ce73c63c2502ea9109735848f171))
* **check:** fail when the catalog's totals disagree with its tables ([#394](https://github.com/Hissal/hskills/issues/394)) ([7db0b1b](https://github.com/Hissal/hskills/commit/7db0b1ba60a1bbd7b713ab976c6252f2f41d4180))
* **full-send:** stop on the fix-round budget and file deferred issues ([d7957a9](https://github.com/Hissal/hskills/commit/d7957a913cf827ad8f2c1cc5f6aa2e0ee34467de))
* **full-stop:** stop on the fix-round budget and file deferred issues ([d7957a9](https://github.com/Hissal/hskills/commit/d7957a913cf827ad8f2c1cc5f6aa2e0ee34467de))
* **implement-spec:** split the verified branch into a PR stack ([#378](https://github.com/Hissal/hskills/issues/378)) ([efac6d5](https://github.com/Hissal/hskills/commit/efac6d501fc3101e95898ede069967d23e400017))
* **issue:** add a skill that files issues in the right triage state ([#410](https://github.com/Hissal/hskills/issues/410)) ([ad5ab40](https://github.com/Hissal/hskills/commit/ad5ab4003f6b8ba08a45f6f5b54dd600d82deaef))
* **pr:** carry and push a PR stack through a tested pr-stack script ([#392](https://github.com/Hissal/hskills/issues/392)) ([5cd293f](https://github.com/Hissal/hskills/commit/5cd293fb2d03ffc00cda033a4ddfed22feb618bd))
* **pr:** keep a PR stack consistent on every change and push ([#376](https://github.com/Hissal/hskills/issues/376)) ([46c1541](https://github.com/Hissal/hskills/commit/46c1541ca7bfd34102a3b94ca210c6529afcd4be))
* **setup-project:** add the agent-autofiled label to the triage mapping ([#413](https://github.com/Hissal/hskills/issues/413)) ([26edbef](https://github.com/Hissal/hskills/commit/26edbef0c7835bc07b1bd20b0cca9548f3419522))
* **to-tickets:** propose PR groups and record each ticket's group ([#377](https://github.com/Hissal/hskills/issues/377)) ([262c49c](https://github.com/Hissal/hskills/commit/262c49c27c09000c0bd842523c610a451a64cf9f))
* **triage:** let settled issues enter at ready-for-agent ([#414](https://github.com/Hissal/hskills/issues/414)) ([7814d8f](https://github.com/Hissal/hskills/commit/7814d8f1a40b5471740d89d9d8ae36f4567eeb9d))
* **unity-pack:** list declared modules and flag one shared assembly ([#364](https://github.com/Hissal/hskills/issues/364)) ([c2fe6ad](https://github.com/Hissal/hskills/commit/c2fe6ad98c4ce497cb774a3f8c2bfa70c512a760))


### Bug Fixes

* **babysit-pr:** read live checks and threads before calling a PR ready ([#401](https://github.com/Hissal/hskills/issues/401)) ([bd312e0](https://github.com/Hissal/hskills/commit/bd312e019b8bfc387a5eaed052426adcb45b6a2e))
* check PR bodies, comments and issues for private details ([#408](https://github.com/Hissal/hskills/issues/408)) ([c8184fd](https://github.com/Hissal/hskills/commit/c8184fd5a5aa0bf90742c25a366b2f25af330b22))
* **code-review:** carry the author's run record and named risks into briefs ([#406](https://github.com/Hissal/hskills/issues/406)) ([5c7001d](https://github.com/Hissal/hskills/commit/5c7001db1fb2f1687d944d5825412772a6648a02))
* **code-review:** load delegating before dispatching reviewers ([#405](https://github.com/Hissal/hskills/issues/405)) ([ad158b7](https://github.com/Hissal/hskills/commit/ad158b7ed55082f6ec5154e4fb48ebae94bcb2b2))
* **command-guard:** fail doctor while Codex runs a stale guard copy ([#362](https://github.com/Hissal/hskills/issues/362)) ([33472ae](https://github.com/Hissal/hskills/commit/33472ae9e24092c799ce76a28afef1e2472fc22f))
* **command-guard:** resolve ${NAME:?} like ${NAME} for rm targets ([#395](https://github.com/Hissal/hskills/issues/395)) ([b118aca](https://github.com/Hissal/hskills/commit/b118aca4e44597bd580d7a714b471e49a5dcb28e))
* **commenting:** name the most specific model in the note ([c1f56ec](https://github.com/Hissal/hskills/commit/c1f56ecf2d0dab4b9ad7c04401eb8d9859be6083))
* **delegating:** cancel tasks that fail on a usage limit ([#380](https://github.com/Hissal/hskills/issues/380)) ([094beff](https://github.com/Hissal/hskills/commit/094beffec88cf7b6078c3d9692b4cd41fd41f71a))
* **delegating:** write the dispatch summary as one plain line ([#396](https://github.com/Hissal/hskills/issues/396)) ([bf6b3f1](https://github.com/Hissal/hskills/commit/bf6b3f141403b22c47e4e373a772bd1be5468a07))
* **pr:** name the most specific model in the footer ([c1f56ec](https://github.com/Hissal/hskills/commit/c1f56ecf2d0dab4b9ad7c04401eb8d9859be6083))
* **receiving-review:** tier findings and judge later rounds by reach ([d7957a9](https://github.com/Hissal/hskills/commit/d7957a913cf827ad8f2c1cc5f6aa2e0ee34467de))
* **setup-project:** resolve a bare number to a GitHub Stack too ([#422](https://github.com/Hissal/hskills/issues/422)) ([13f1460](https://github.com/Hissal/hskills/commit/13f1460ca7dc7a842859c59e2d87bf72eb629fa5))
* **triage:** clear the agent-autofiled mark when applying an outcome ([#421](https://github.com/Hissal/hskills/issues/421)) ([f801dac](https://github.com/Hissal/hskills/commit/f801dac5a3bf257210044245d94563accb0ddb90))
* **triage:** keep choices a trial can settle with the agent ([#388](https://github.com/Hissal/hskills/issues/388)) ([4882c73](https://github.com/Hissal/hskills/commit/4882c7394d61070e42d5f350d018f3080f17b330))
* **triage:** put triage decisions to the maintainer in grilling rounds ([#393](https://github.com/Hissal/hskills/issues/393)) ([e5ab383](https://github.com/Hissal/hskills/commit/e5ab383419a8bf64e750d88a231e0ae09b74fc4e))
* **unity-pack:** open a resident headless editor with unity open ([#404](https://github.com/Hissal/hskills/issues/404)) ([ae12edf](https://github.com/Hissal/hskills/commit/ae12edf565605e581b345b82d0fe8a319b7714b7))

## 0.1.0 (2026-11-09)


### Features

* **architecture-review:** add architecture-review from the fork's scan ([#231](https://github.com/Hissal/skill-collection/issues/231)) ([1e52320](https://github.com/Hissal/skill-collection/commit/1e52320d70c34cca72f60772a70487199cc93f8e))
* **architecture-review:** combine, rate and cut candidates first ([#355](https://github.com/Hissal/skill-collection/issues/355)) ([04aa3bc](https://github.com/Hissal/skill-collection/commit/04aa3bcc1a7b5a39ef7d70042e88a95ab4f84e56))
* **blast-radius:** prove what a change breaks outside its diff ([#225](https://github.com/Hissal/skill-collection/issues/225)) ([0220f36](https://github.com/Hissal/skill-collection/commit/0220f36f49324b64bf8776f5e60926b213bf5e54))
* **break-ui:** exercise a UI with realistic worst-case data ([#224](https://github.com/Hissal/skill-collection/issues/224)) ([46aa5eb](https://github.com/Hissal/skill-collection/commit/46aa5eb4c7072549be6f906ff391b0504e6c868d))
* **check:** check pack membership, plugin lists, releases and steering ([#210](https://github.com/Hissal/skill-collection/issues/210)) ([1308b11](https://github.com/Hissal/skill-collection/commit/1308b11d4c4cce036583eaa810ea2122c7b36894))
* **code-review:** add the code-review skill ([#227](https://github.com/Hissal/skill-collection/issues/227)) ([333d49a](https://github.com/Hissal/skill-collection/commit/333d49af20511d6f89d21b91d0e467dd278fb610))
* **collection:** define the skill format and collection checks ([#178](https://github.com/Hissal/skill-collection/issues/178)) ([930e499](https://github.com/Hissal/skill-collection/commit/930e499709682b97228a3d8a142e3997f515ff3c))
* **command-guard:** register the guard in the hskills marketplace ([#360](https://github.com/Hissal/skill-collection/issues/360)) ([d343957](https://github.com/Hissal/skill-collection/commit/d343957eac0ab66ae09d0d1f914081e1bf5bd7f8))
* **comments:** mark and check comments posted on the owner's behalf ([#217](https://github.com/Hissal/skill-collection/issues/217)) ([3bc43dc](https://github.com/Hissal/skill-collection/commit/3bc43dc9ce2f76ea5b50f0421c0fc1f947603f75))
* **constraints:** turn the quality bar into enforced checks ([#346](https://github.com/Hissal/skill-collection/issues/346)) ([8074908](https://github.com/Hissal/skill-collection/commit/8074908d2489a8339e5cb66c6b788136bc35df42))
* **core:** build the design, diagnosis, testing and prototyping skills ([#281](https://github.com/Hissal/skill-collection/issues/281)) ([65e0c35](https://github.com/Hissal/skill-collection/commit/65e0c35ac3e43dd1c1e91104f6db8f7813babbe3))
* **core:** build the planning and delegation skills ([#262](https://github.com/Hissal/skill-collection/issues/262)) ([2e03fe0](https://github.com/Hissal/skill-collection/commit/2e03fe0cbd3f46602aa44c42a2379dd9baa47b8a))
* **core:** build the writing, continuity and guidance skills ([#323](https://github.com/Hissal/skill-collection/issues/323)) ([a7940db](https://github.com/Hissal/skill-collection/commit/a7940db5a7852b64a32e61ccae77fa4db1281401))
* **csharp-pack:** add the C# pack with compatibility references ([#213](https://github.com/Hissal/skill-collection/issues/213)) ([ac31be1](https://github.com/Hissal/skill-collection/commit/ac31be173bbce0e2fd3016299835ea4457d9eb06))
* **dependency-audit:** audit dependency and supply-chain risk ([#223](https://github.com/Hissal/skill-collection/issues/223)) ([825be20](https://github.com/Hissal/skill-collection/commit/825be20a2997f347de1846e3dc17aff244ba24a7))
* **eval:** stop trigger sessions early and run evals once per spec ([#320](https://github.com/Hissal/skill-collection/issues/320)) ([3c74ea6](https://github.com/Hissal/skill-collection/commit/3c74ea6646473a771671937b5c1fe729a48092e2))
* **guard:** add command guard v0 ([#58](https://github.com/Hissal/skill-collection/issues/58)) ([1e8e2ff](https://github.com/Hissal/skill-collection/commit/1e8e2ffb0b69b9204a1e64c251e2f3c1e2ae0dd0))
* **guide:** add the guide with core routes and pack guide discovery ([#197](https://github.com/Hissal/skill-collection/issues/197)) ([d5de32d](https://github.com/Hissal/skill-collection/commit/d5de32d5786b818ccbfae61c89dced7dfc0018cd))
* **hillclimb:** improve one metric through kept-or-reverted experiments ([#226](https://github.com/Hissal/skill-collection/issues/226)) ([bab1741](https://github.com/Hissal/skill-collection/commit/bab1741b4251a1623adb1ac491c8cbc01563def5))
* **implement-spec:** check each ticket's diff in a fresh reviewer subagent ([#344](https://github.com/Hissal/skill-collection/issues/344)) ([0f2f321](https://github.com/Hissal/skill-collection/commit/0f2f3217f82b5e71010fef4d2f0031935865a8c4))
* **implement-spec:** run checks that merges make stale once at the end ([#342](https://github.com/Hissal/skill-collection/issues/342)) ([6e7ce0f](https://github.com/Hissal/skill-collection/commit/6e7ce0f65fa438a45504a9e8ccab91487a3a01c2))
* **in-progress-pack:** add the council trial ([#350](https://github.com/Hissal/skill-collection/issues/350)) ([aab1c54](https://github.com/Hissal/skill-collection/commit/aab1c54056c9aeee74093b2243d4f88e9a0d6fa8))
* **in-progress-pack:** add the pack, its guide and the first trials ([#347](https://github.com/Hissal/skill-collection/issues/347)) ([9669e33](https://github.com/Hissal/skill-collection/commit/9669e3337ae15888bebec5668638730c78094d2f))
* **install:** build the install and release foundation ([#180](https://github.com/Hissal/skill-collection/issues/180)) ([30d9d3a](https://github.com/Hissal/skill-collection/commit/30d9d3a709987445949b416669740532fd0f0f7a))
* **migrating:** move consumers through a compatibility transition ([#222](https://github.com/Hissal/skill-collection/issues/222)) ([a7d9030](https://github.com/Hissal/skill-collection/commit/a7d903043ed4886561aa1f624571f5e1cada1c57))
* **onboarding-guide:** generate the automatic guide from the core guide ([#212](https://github.com/Hissal/skill-collection/issues/212)) ([f3f2983](https://github.com/Hissal/skill-collection/commit/f3f298314fa2d25ac58d39c83ed404c988765182))
* **pr:** open PR bodies with Why and add the Not done line ([#306](https://github.com/Hissal/skill-collection/issues/306)) ([d456be5](https://github.com/Hissal/skill-collection/commit/d456be5173c40d138e8c88ed01d538bb6ac3a82c))
* **prototype:** explore project and session freeze boundaries ([6daf230](https://github.com/Hissal/skill-collection/commit/6daf23006479fee31e267861298b85f7da6f66c5))
* **receiving-review:** add the receiving-review skill ([#232](https://github.com/Hissal/skill-collection/issues/232)) ([4ec6be6](https://github.com/Hissal/skill-collection/commit/4ec6be618e001ea658b905b58bc3b82826b9bead))
* **reviewing:** add the reviewing skill ([#218](https://github.com/Hissal/skill-collection/issues/218)) ([5683942](https://github.com/Hissal/skill-collection/commit/568394224dfe3d63d6abbca185bca87e64223c13))
* **risky-changes:** measure a risky change against real data ([#220](https://github.com/Hissal/skill-collection/issues/220)) ([a8dd652](https://github.com/Hissal/skill-collection/commit/a8dd652a594cc553acbf50c4688965004d56b16a))
* **second-opinion:** add the second-opinion skill ([#228](https://github.com/Hissal/skill-collection/issues/228)) ([bb698eb](https://github.com/Hissal/skill-collection/commit/bb698ebdbdbf31ca2f3130187123526a36cb40b7))
* **setup-project:** build the setup-project skill ([#307](https://github.com/Hissal/skill-collection/issues/307)) ([94a6983](https://github.com/Hissal/skill-collection/commit/94a6983e134e858ea79c3988b68a8cc87d48269b))
* **test-review:** add the test-review skill ([#230](https://github.com/Hissal/skill-collection/issues/230)) ([3ad1533](https://github.com/Hissal/skill-collection/commit/3ad153393d5add93a1fa01d980bb9c7e5e888d3c))
* **unity-pack:** build the Unity pack ([#310](https://github.com/Hissal/skill-collection/issues/310)) ([24dcd33](https://github.com/Hissal/skill-collection/commit/24dcd337da5d7fe90a307659578f9455e9e7f1fc))
* **verifying:** require evidence on a named tree before any claim ([#221](https://github.com/Hissal/skill-collection/issues/221)) ([9372f45](https://github.com/Hissal/skill-collection/commit/9372f45fbc492a23bd97cf81357b2021e061673f))
* **why:** explain why code ended up this way from history ([#219](https://github.com/Hissal/skill-collection/issues/219)) ([6427763](https://github.com/Hissal/skill-collection/commit/6427763484b3e507e5b1b9c9cdaeecdb1ba0423f))


### Bug Fixes

* **architecture-review:** announce the scope before exploring ([#236](https://github.com/Hissal/skill-collection/issues/236)) ([ec0de1b](https://github.com/Hissal/skill-collection/commit/ec0de1ba0e02826dfee0c8f669c47d058dae9174))
* **architecture-review:** match the skill id to its name ([#280](https://github.com/Hissal/skill-collection/issues/280)) ([22e3480](https://github.com/Hissal/skill-collection/commit/22e3480dfd2528a05e07da7fdafa79f8024d2310))
* **architecture-review:** rate every lead and read test rigs whole ([#358](https://github.com/Hissal/skill-collection/issues/358)) ([79e2273](https://github.com/Hissal/skill-collection/commit/79e2273aff6610d1021977764632611844ef621b))
* **check:** give the install cases a 900s limit inside the check ([#261](https://github.com/Hissal/skill-collection/issues/261)) ([f9f65bc](https://github.com/Hissal/skill-collection/commit/f9f65bc9a78cc07cae67994864318ed0c943fec0))
* **delegating:** stop children waking the parent while they wait ([#343](https://github.com/Hissal/skill-collection/issues/343)) ([fb5cd1e](https://github.com/Hissal/skill-collection/commit/fb5cd1e6b13e78199722733efe610a7a43378eb7))
* **docs:** list every open issue in the tracker guide ([#309](https://github.com/Hissal/skill-collection/issues/309)) ([c8d78da](https://github.com/Hissal/skill-collection/commit/c8d78da04c6c96cb646a06a573fa5bbe3a0cc4c9))
* **eval:** count a skill read inside a read-only compound command ([#345](https://github.com/Hissal/skill-collection/issues/345)) ([cbaf857](https://github.com/Hissal/skill-collection/commit/cbaf857ec257fa422df4cff02416a2b731d9b5db))
* **in-progress-pack:** drop arena's rule about delivery flows running it ([#349](https://github.com/Hissal/skill-collection/issues/349)) ([bbb124a](https://github.com/Hissal/skill-collection/commit/bbb124a391040b75d44e19d76970e4607c152c3b))
* **pr:** link delivered issues Closes or Refs by their state ([#325](https://github.com/Hissal/skill-collection/issues/325)) ([09f5c84](https://github.com/Hissal/skill-collection/commit/09f5c84bf0a130852cc4033142157af53801a598))
* **pr:** stop pointing pr at writing-for-agents ([#333](https://github.com/Hissal/skill-collection/issues/333)) ([7c6a144](https://github.com/Hissal/skill-collection/commit/7c6a144fa18aca74927892d2b7c2d783b216593d))
* **receiving-review:** keep a read-only confirmed finding confirmed ([#234](https://github.com/Hissal/skill-collection/issues/234)) ([9b831d1](https://github.com/Hissal/skill-collection/commit/9b831d118b2bfa535d98540e60e4d3a7237f0896))
* **retro:** find the incidents nobody commented on ([#332](https://github.com/Hissal/skill-collection/issues/332)) ([7e0bf23](https://github.com/Hissal/skill-collection/commit/7e0bf2321db606c2ef64cef12b0c552a00788789))
* **test-review:** name exact duplicate tests as hard to maintain ([#235](https://github.com/Hissal/skill-collection/issues/235)) ([ece6686](https://github.com/Hissal/skill-collection/commit/ece6686ae3d7f68f1e6bb4ebea0b4babe0e471a3))
* **test:** remove test temp folders when a run is killed ([#334](https://github.com/Hissal/skill-collection/issues/334)) ([5cc3fe3](https://github.com/Hissal/skill-collection/commit/5cc3fe3a85a96975b6f9b490b5cb32ad14f761e0))
* **unity-pack:** drop the licence-seat limit from parallel planning ([#341](https://github.com/Hissal/skill-collection/issues/341)) ([19fa183](https://github.com/Hissal/skill-collection/commit/19fa183ad6e83ac9c4d7839b5a277889028a9348))
